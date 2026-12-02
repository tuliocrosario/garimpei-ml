"""Gera o ML_REFRESH_TOKEN (só precisa rodar uma vez, ou se o robô pedir).

Rode no seu computador:  python robo/autorizar.py
Ele pede o Client ID e o Client Secret do seu aplicativo no portal de
desenvolvedores do ML, abre a página de autorização e te devolve o
refresh token para colar no GitHub.
"""

import json
import urllib.error
import urllib.parse
import urllib.request
import webbrowser

API = "https://api.mercadolibre.com/oauth/token"
AUTH = "https://auth.mercadolivre.com.br/authorization"


def main():
    print("=== Autorizar o robô GarimpeiML no Mercado Livre ===\n")
    cid = input("Client ID (ID do aplicativo): ").strip()
    seg = input("Client Secret (Chave secreta): ").strip()
    redir = input("URI de redirect (a mesma cadastrada no app) [https://www.google.com]: ").strip() \
        or "https://www.google.com"

    url = AUTH + "?" + urllib.parse.urlencode(
        {"response_type": "code", "client_id": cid, "redirect_uri": redir})
    print("\n1) Vou abrir o navegador. Entre na sua conta do ML e clique em 'Permitir'.")
    print("   Se não abrir sozinho, copie este endereço:\n   " + url)
    webbrowser.open(url)
    print("\n2) Depois de permitir, o navegador vai para uma página cujo endereço tem '?code=TG-...'.")
    volta = input("   Cole aqui o endereço inteiro dessa página: ").strip()

    codigo = urllib.parse.parse_qs(urllib.parse.urlparse(volta).query).get("code", [volta])[0]
    dados = urllib.parse.urlencode({
        "grant_type": "authorization_code", "client_id": cid, "client_secret": seg,
        "code": codigo, "redirect_uri": redir}).encode()
    req = urllib.request.Request(API, data=dados, headers={
        "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            resp = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        print("\nO ML recusou:", e.code, e.read().decode(errors="replace")[:400])
        print("Confira o Client Secret e se a URI de redirect é idêntica à do app. O código vale só alguns minutos.")
        return

    print("\nPronto! Copie o valor abaixo e salve no GitHub como Secret ML_REFRESH_TOKEN:\n")
    print("   " + resp.get("refresh_token", "(o ML não devolveu refresh_token: marque 'offline_access' no app)"))
    print("\nNão compartilhe esse valor com ninguém.")


if __name__ == "__main__":
    main()
