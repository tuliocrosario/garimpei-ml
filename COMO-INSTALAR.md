# GarimpeiML: robô de ofertas do Mercado Livre

Na nuvem do GitHub, o robô busca ofertas no Mercado Livre 3 vezes por dia (7h, 11h e 17h) e monta um **painel no celular**. Você gera os links de afiliado de todas as ofertas de uma vez e envia cada uma no grupo do WhatsApp com 2 toques.

Custo: **R$ 0**. Instalação: cerca de 30 minutos, uma vez só.

---

## Já funciona hoje, sem a API do ML: botão "Capturar ofertas"

Enquanto o ML não libera a criação do aplicativo, as ofertas vêm da sua **Central de Afiliados**:

1. No PC, abra `https://tuliocrosario.github.io/garimpei-ml/instalar.html` e arraste o botão **⛏️ Capturar ofertas** para a barra de favoritos do Chrome (uma vez só).
2. Abra a Central de Afiliados, role a página e clique no favorito.
3. O painel abre com as ofertas com desconto, da maior para a menor comissão. Daí em diante é o uso normal descrito mais abaixo.

No PC, use **Copiar foto** (cole no WhatsApp com Ctrl+V) e depois **Copiar texto** (cole na legenda).

---

## Passo 1: Criar o repositório no GitHub

1. Crie uma conta em **github.com** (se ainda não tiver).
2. Clique em **+ → New repository**.
   - Nome: `garimpei-ml`
   - Marque **Public**. O painel grátis exige repositório público. Lá ficam só as ofertas, nenhuma senha.
   - Clique em **Create repository**.
3. Na página do repositório, clique em **uploading an existing file**. Arraste **todo o conteúdo** da pasta `garimpei-ml`, inclusive a pasta `.github`, e clique em **Commit changes**.

## Passo 2: Criar o aplicativo no portal de desenvolvedores do ML

1. Entre em **developers.mercadolivre.com.br** com a sua conta do ML e vá em **Minhas aplicações → Criar aplicação**.
2. Preencha:
   - **Nome:** GarimpeiML Robô
   - **Descrição:** Busca de ofertas para divulgação como afiliado
   - **URI de redirect:** `https://www.google.com`
   - **Escopos/permissões:** leitura (*read*) e **offline_access**
   - Deixe o **PKCE desligado**.
3. Salve e anote o **Client ID** (ID do aplicativo) e o **Client Secret** (chave secreta).

## Passo 3: Gerar o "refresh token" (a chave de acesso do robô)

No seu computador, dentro da pasta `garimpei-ml`, rode:

```
python robo/autorizar.py
```

Ele pede o Client ID e o Secret, abre o ML para você clicar em **Permitir** e, no fim, mostra o **refresh token**. Copie esse valor.

> Se preferir, me chame nesse passo que eu rodo junto com você.

## Passo 4: Criar a chave que deixa o robô se manter logado

O ML troca o refresh token a cada uso, e o robô precisa salvar o novo sozinho. Para isso:

1. No GitHub, abra **sua foto → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Preencha:
   - **Nome:** robo-garimpei
   - **Expiração:** 1 ano
   - **Repository access:** *Only select repositories* → `garimpei-ml`
   - **Permissions → Repository permissions → Secrets:** *Read and write*
3. Gere o token e copie o valor.

## Passo 5: Guardar as chaves no repositório

No repositório, vá em **Settings → Secrets and variables → Actions → New repository secret** e crie **4 secrets**:

| Nome | Valor |
|---|---|
| `ML_CLIENT_ID` | Client ID do passo 2 |
| `ML_CLIENT_SECRET` | Client Secret do passo 2 |
| `ML_REFRESH_TOKEN` | refresh token do passo 3 |
| `GH_PAT` | token do passo 4 |

Ninguém consegue ler esses valores depois de salvos, nem quem visita o repositório.

## Passo 6: Ligar o painel

1. Abra **Settings → Pages**.
2. Em **Source**, escolha **Deploy from a branch**, depois **Branch: main** e pasta **/docs**. Clique em **Save**.
3. Em 1 ou 2 minutos aparece o endereço do seu painel: `https://SEU-USUARIO.github.io/garimpei-ml/`

## Passo 7: Primeira rodada

1. Abra a aba **Actions**. Se o GitHub pedir, clique em *I understand… enable*.
2. Abra **Buscar ofertas → Run workflow → Run workflow**.
3. Espere ficar verde ✅ e abra o painel no celular.
4. No celular, use **Adicionar à tela inicial** para o painel virar um "app".

Se ficar vermelho ❌, abra a execução, copie a mensagem de erro e me mande.

---

## Uso no dia a dia (2 a 5 minutos)

1. Abra o painel e toque em **Copiar URLs**.
2. Toque em **Abrir Gerador de links**, cole as URLs, toque em **Gerar** e depois em **Copiar todos** (links curtos).
3. Volte ao painel, cole os links e toque em **Aplicar links**.
4. Em cada oferta, toque em **Enviar no WhatsApp**, escolha o app e o grupo, e pronto. O texto também vai para a área de transferência: se a legenda não aparecer junto da foto, é só colar.

O painel marca o que já foi postado. O robô não repete o mesmo produto por 7 dias.

## Ajustes (arquivo `config.json`, dá para editar direto no GitHub)

| Campo | O que faz |
|---|---|
| `desconto_minimo` | Desconto mínimo em % (padrão 20) |
| `preco_minimo` / `preco_maximo` | Faixa de preço |
| `ofertas_por_rodada` | Quantas ofertas por atualização (padrão 20) |
| `dias_sem_repetir` | Dias até um produto poder voltar |
| `so_frete_gratis` | `true` para mostrar só ofertas com frete grátis |
| `buscas` | Lista de termos que o robô pesquisa (a cada rodada ele sorteia alguns) |

Para mudar os horários, edite a linha `cron` em `.github/workflows/ofertas.yml`. O horário é em UTC, que é Brasília + 3h.

O texto da mensagem se edita no próprio painel, em **Modelo da mensagem**.

## Regras do programa de afiliados

- Use sempre o link gerado pela Central, **sem encurtar nem editar**. O painel só aceita links `meli.la` e do ML.
- Os preços mudam rápido. Por isso a mensagem traz "Preço sujeito a alteração".
