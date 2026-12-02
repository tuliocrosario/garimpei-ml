"""Robô GarimpeiML: busca ofertas no Mercado Livre pela API oficial e monta o painel.

Uso:
  python robo/buscar_ofertas.py              # rodada normal (precisa das credenciais)
  python robo/buscar_ofertas.py --diagnostico # testa as credenciais e a API
  python robo/buscar_ofertas.py --demo        # gera ofertas de exemplo, sem API

Credenciais (variáveis de ambiente, no GitHub ficam em "Secrets"):
  ML_CLIENT_ID, ML_CLIENT_SECRET, ML_REFRESH_TOKEN

Só usa a biblioteca padrão do Python: não precisa instalar nada.
"""

import json
import os
import random
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(RAIZ, "config.json")
HISTORICO = os.path.join(RAIZ, "dados", "historico.json")
SAIDA = os.path.join(RAIZ, "docs", "ofertas.json")
PASTA_IMG = os.path.join(RAIZ, "docs", "img")
NOVO_REFRESH = os.environ.get("ML_NOVO_REFRESH_ARQUIVO", os.path.join(RAIZ, ".novo_refresh_token"))

API = "https://api.mercadolibre.com"
BRT = timezone(timedelta(hours=-3))
UA = "GarimpeiML-robo/1.0"


# ---------------------------------------------------------------- HTTP

def http(metodo, url, dados=None, token=None, tentativas=3):
    corpo = urllib.parse.urlencode(dados).encode() if dados else None
    cab = {"User-Agent": UA, "Accept": "application/json"}
    if corpo:
        cab["Content-Type"] = "application/x-www-form-urlencoded"
    if token:
        cab["Authorization"] = f"Bearer {token}"
    for i in range(tentativas):
        req = urllib.request.Request(url, data=corpo, headers=cab, method=metodo)
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.status, json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            texto = e.read().decode(errors="replace")
            if e.code in (429, 500, 502, 503) and i < tentativas - 1:
                time.sleep(2 * (i + 1))
                continue
            try:
                return e.code, json.loads(texto)
            except ValueError:
                return e.code, {"erro": texto[:300]}
        except urllib.error.URLError as e:
            if i < tentativas - 1:
                time.sleep(2)
                continue
            return 0, {"erro": str(e)}
    return 0, {"erro": "sem resposta"}


# ---------------------------------------------------------------- Autenticação

def obter_token():
    cid = os.environ.get("ML_CLIENT_ID", "").strip()
    seg = os.environ.get("ML_CLIENT_SECRET", "").strip()
    ref = os.environ.get("ML_REFRESH_TOKEN", "").strip()
    if not cid or not seg:
        sair("Faltam ML_CLIENT_ID e ML_CLIENT_SECRET. Veja o COMO-INSTALAR.md, passo 2.")

    if ref:
        st, r = http("POST", f"{API}/oauth/token", {
            "grant_type": "refresh_token", "client_id": cid,
            "client_secret": seg, "refresh_token": ref})
        if st == 200 and r.get("access_token"):
            novo = r.get("refresh_token")
            if novo and novo != ref:
                # O ML troca o refresh token a cada uso: guardamos o novo
                # para o GitHub atualizar o Secret ao fim da rodada.
                with open(NOVO_REFRESH, "w", encoding="utf-8") as f:
                    f.write(novo)
            return r["access_token"]
        print(f"[aviso] refresh_token recusado ({st}): {r.get('message') or r.get('error') or r}")

    st, r = http("POST", f"{API}/oauth/token", {
        "grant_type": "client_credentials", "client_id": cid, "client_secret": seg})
    if st == 200 and r.get("access_token"):
        return r["access_token"]
    sair(f"Não consegui entrar na API do ML ({st}): {r.get('message') or r.get('error') or r}\n"
         "Rode de novo o robo/autorizar.py para gerar um novo ML_REFRESH_TOKEN.")


# ---------------------------------------------------------------- Busca

def buscar(termo, token, limite):
    q = urllib.parse.urlencode({"q": termo, "limit": min(limite, 50)})
    st, r = http("GET", f"{API}/sites/MLB/search?{q}", token=token)
    if st != 200:
        print(f"[aviso] busca '{termo}' falhou ({st}): {r.get('message') or r.get('error') or ''}")
        return []
    return r.get("results", [])


def imagem_grande(url):
    if not url:
        return ""
    url = url.replace("http://", "https://")
    for fim in ("-I.jpg", "-I.webp"):
        if url.endswith(fim):
            return url[: -len(fim)] + "-O.jpg"
    return url


def normalizar(item):
    preco = item.get("price")
    orig = item.get("original_price")
    if not preco or not orig or orig <= preco:
        return None
    desconto = round((1 - preco / orig) * 100)
    frete = bool((item.get("shipping") or {}).get("free_shipping"))
    return {
        "id": item["id"],
        "titulo": item.get("title", "").strip(),
        "preco": round(preco, 2),
        "preco_original": round(orig, 2),
        "desconto": desconto,
        "frete_gratis": frete,
        "url": item.get("permalink", "").split("#")[0],
        "imagem_ml": imagem_grande(item.get("thumbnail", "")),
        "condicao": item.get("condition", ""),
    }


def baixar_imagem(oferta):
    os.makedirs(PASTA_IMG, exist_ok=True)
    nome = f"{oferta['id']}.jpg"
    destino = os.path.join(PASTA_IMG, nome)
    if not os.path.exists(destino) and oferta.get("imagem_ml"):
        try:
            req = urllib.request.Request(oferta["imagem_ml"], headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r, open(destino, "wb") as f:
                f.write(r.read())
        except Exception as e:  # imagem é opcional: o painel usa a do ML
            print(f"[aviso] imagem de {oferta['id']} não baixou: {e}")
            return ""
    return f"img/{nome}"


# ---------------------------------------------------------------- Histórico

def carregar_json(caminho, padrao):
    try:
        with open(caminho, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, ValueError):
        return padrao


def salvar_json(caminho, dados):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    with open(caminho, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=1)


def limpar_imagens(manter):
    if not os.path.isdir(PASTA_IMG):
        return
    for nome in os.listdir(PASTA_IMG):
        if nome.endswith(".jpg") and nome[:-4] not in manter:
            os.remove(os.path.join(PASTA_IMG, nome))


# ---------------------------------------------------------------- Rodadas

def rodada(token, cfg):
    agora = datetime.now(BRT)
    hist = carregar_json(HISTORICO, {})
    limite_hist = agora - timedelta(days=cfg["dias_sem_repetir"])
    hist = {k: v for k, v in hist.items() if datetime.fromisoformat(v) > limite_hist}

    termos = cfg["buscas"][:]
    random.shuffle(termos)
    termos = termos[: cfg.get("buscas_por_rodada", 6)]

    candidatos = {}
    for termo in termos:
        for item in buscar(termo, token, cfg["por_busca"]):
            o = normalizar(item)
            if not o or o["id"] in hist or o["id"] in candidatos:
                continue
            if o["condicao"] and o["condicao"] != "new":
                continue
            if o["desconto"] < cfg["desconto_minimo"]:
                continue
            if not (cfg["preco_minimo"] <= o["preco"] <= cfg["preco_maximo"]):
                continue
            if cfg["so_frete_gratis"] and not o["frete_gratis"]:
                continue
            o["busca"] = termo
            candidatos[o["id"]] = o
        time.sleep(0.3)

    # Mistura as buscas: no máximo 3 ofertas por termo, maiores descontos primeiro.
    por_termo, escolhidas = {}, []
    for o in sorted(candidatos.values(), key=lambda x: -x["desconto"]):
        if por_termo.get(o["busca"], 0) >= 3:
            continue
        por_termo[o["busca"]] = por_termo.get(o["busca"], 0) + 1
        escolhidas.append(o)
        if len(escolhidas) >= cfg["ofertas_por_rodada"]:
            break

    for o in escolhidas:
        o["imagem"] = baixar_imagem(o) or o["imagem_ml"]
        o["encontrada_em"] = agora.isoformat()
        hist[o["id"]] = agora.isoformat()

    salvar_json(HISTORICO, hist)
    total = publicar(escolhidas, agora, cfg)
    print(f"OK: {len(escolhidas)} ofertas novas (de {len(candidatos)} candidatas, "
          f"{len(termos)} buscas). Painel com {total}.")


def publicar(novas, agora, cfg=None):
    """O painel acumula as ofertas das últimas horas: as novas entram no topo."""
    cfg = cfg or {}
    horas = cfg.get("horas_no_painel", 24)
    maximo = cfg.get("maximo_no_painel", 60)
    limite = agora - timedelta(hours=horas)
    ids_novas = {o["id"] for o in novas}
    antigas = []
    for o in carregar_json(SAIDA, {}).get("ofertas", []):
        try:
            quando = datetime.fromisoformat(o.get("encontrada_em", ""))
        except ValueError:
            continue
        if o["id"] not in ids_novas and quando > limite:
            antigas.append(o)
    ofertas = (novas + antigas)[:maximo]
    if not novas and len(antigas) == len(carregar_json(SAIDA, {}).get("ofertas", [])):
        print("Nenhuma oferta nova; painel mantido.")
        return len(ofertas)
    salvar_json(SAIDA, {"atualizado_em": agora.isoformat(), "ofertas": ofertas})
    limpar_imagens({o["id"] for o in ofertas})
    return len(ofertas)


def demo():
    exemplos = [
        ("Cordão de Luzes Natalinas 100 LED Branco Quente 9.5m", 20.90, 29.90, True),
        ("Kit 10 Cuecas Boxer Zorba Algodão Sem Costura", 170.96, 449.99, True),
        ("Jogo De Jantar 10 Peças Ryo Maresia", 173.91, 329.89, True),
        ("Árvore Natal Pinheiro Luxo 180cm 480 Galhos", 129.90, 299.90, False),
        ("Relógio Technos Feminino Preto Aço Inox 50m", 303.05, 529.00, True),
    ]
    ofertas = []
    for i, (t, p, o, f) in enumerate(exemplos):
        ofertas.append({
            "id": f"MLBDEMO{i}", "titulo": t, "preco": p, "preco_original": o,
            "desconto": round((1 - p / o) * 100), "frete_gratis": f,
            "url": "https://www.mercadolivre.com.br/ofertas", "imagem": "", "imagem_ml": "",
            "busca": "demo", "encontrada_em": datetime.now(BRT).isoformat()})
    publicar(ofertas, datetime.now(BRT))
    print(f"Demo: {len(ofertas)} ofertas de exemplo em docs/ofertas.json")


def diagnostico():
    token = obter_token()
    print("Login na API: OK")
    st, r = http("GET", f"{API}/users/me", token=token)
    print(f"/users/me -> {st} {r.get('nickname', '')}")
    itens = buscar("fone bluetooth", token, 10)
    print(f"Busca 'fone bluetooth' -> {len(itens)} resultados")
    com_desc = [normalizar(i) for i in itens]
    com_desc = [x for x in com_desc if x]
    print(f"  com desconto: {len(com_desc)}")
    for x in com_desc[:3]:
        print(f"  - {x['desconto']}% {x['titulo'][:60]}  R$ {x['preco']}")
    if os.path.exists(NOVO_REFRESH):
        print("\nATENÇÃO: o ML trocou seu refresh token. O novo está em .novo_refresh_token")


def sair(msg):
    print(f"ERRO: {msg}")
    sys.exit(1)


if __name__ == "__main__":
    if "--demo" in sys.argv:
        demo()
    elif "--diagnostico" in sys.argv:
        diagnostico()
    else:
        rodada(obter_token(), carregar_json(CONFIG, {}))
