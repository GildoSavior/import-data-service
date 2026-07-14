# Deploy Guide

Documentação para configurar o deploy do import-data-service pela primeira vez, e para operar a partir daí.

---

## Arquitetura de deploy

- Código vive em GitHub (branches: master=dev, prod=produção)
- Push para prod dispara pipeline GitHub Actions
- Pipeline: test → build → push ghcr.io → deploy via SSH ao VPS
- VPS pull da imagem ghcr.io, corre migrations, restart, healthcheck
- Rollback automático se healthcheck falhar

## Bloco B — Setup inicial do VPS (uma vez só)

Estes passos correm no VPS via SSH. Só precisam ser feitos uma vez.

### 1. Aceder ao VPS

    ssh savior@194.163.162.165

### 2. Criar SSH key dedicada para deploys

Vamos criar uma SSH key exclusiva para a pipeline (nunca use a tua key pessoal para automação).

No teu PC local (não no VPS):

    ssh-keygen -t ed25519 -C "github-actions-import-data-service" -f ~/.ssh/import_data_deploy -N ""

Isto gera dois ficheiros:

- `~/.ssh/import_data_deploy` (chave privada — vai para GitHub Secrets)
- `~/.ssh/import_data_deploy.pub` (chave pública — vai para o VPS)

Copia a pública para o VPS:

    ssh-copy-id -i ~/.ssh/import_data_deploy.pub savior@194.163.162.165

Testa que funciona:

    ssh -i ~/.ssh/import_data_deploy savior@194.163.162.165 "echo OK"

Deve responder OK.

### 3. Criar diretório da app no VPS

    ssh savior@194.163.162.165
    mkdir -p ~/import-data-service
    cd ~/import-data-service

### 4. Configurar Nginx para data-api.gildosalvador.com

No VPS como root ou com sudo:

    sudo nano /etc/nginx/sites-available/data-api

Cola:

    server {
        server_name data-api.gildosalvador.com;

        location / {
            proxy_pass http://127.0.0.1:3000;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_read_timeout 60s;
            proxy_send_timeout 60s;
        }

        listen 80;
        listen [::]:80;
    }

Ativar o site:

    sudo ln -s /etc/nginx/sites-available/data-api /etc/nginx/sites-enabled/
    sudo nginx -t
    sudo systemctl reload nginx

### 5. Emitir certificado SSL

    sudo certbot --nginx -d data-api.gildosalvador.com

Escolhe redirect HTTP→HTTPS quando perguntar.

### 6. Verificar que Nginx responde

    curl -I https://data-api.gildosalvador.com

Deve retornar 502 (esperado — não há app ainda) ou 404. Mas SEM erro SSL.

## Bloco C — Configurar GitHub Secrets

Vai a: https://github.com/GildoSavior/import-data-service/settings/secrets/actions

Cria os seguintes secrets (Repository secrets):

| Secret | Valor |
|---|---|
| VPS_HOST | 194.163.162.165 |
| VPS_USER | savior |
| VPS_SSH_KEY | Conteúdo completo de ~/.ssh/import_data_deploy (a chave privada, incluindo BEGIN e END) |
| API_KEY | Uma nova key forte para produção. Gera com: openssl rand -hex 32 |
| POSTGRES_USER | data |
| POSTGRES_PASSWORD | Uma password forte para o Postgres de produção. Gera com: openssl rand -base64 24 |
| EBAY_CLIENT_ID | O App ID do teu Production Keyset |
| EBAY_CLIENT_SECRET | O Cert ID do teu Production Keyset |
| TELEGRAM_BOT_TOKEN | Token do BotFather |
| TELEGRAM_CHAT_ID | O teu chat ID |

### Cria o environment "production" no GitHub

Vai a Settings → Environments → New environment → name "production" → Configure environment.

Podes adicionar rules como "required reviewers" se quiseres aprovação manual antes do deploy. Por agora, deixa vazio.

## Primeiro deploy

    git checkout -b prod
    git push -u origin prod

A pipeline dispara automaticamente. Segue em https://github.com/GildoSavior/import-data-service/actions

Ao completar, testa:

    curl https://data-api.gildosalvador.com/health

## Deploys subsequentes

Quando queres deployar novas alterações:

    git checkout master
    # ... trabalho, commits ...
    git checkout prod
    git merge master
    git push origin prod

A pipeline dispara e atualiza produção automaticamente.

## Troubleshooting

### Deploy falha no test job

Os testes locais devem passar antes de fazer push para prod. Corre npm run test:integration localmente primeiro.

### Deploy falha no build-and-push

Verifica no GitHub Actions logs — geralmente é problema de Dockerfile ou dependências.

### Deploy falha no deploy job (SSH)

- Confirma VPS_SSH_KEY correta (chave privada completa, sem espaços)
- Confirma VPS_HOST correto (IP)
- Testa manualmente: `ssh -i ~/.ssh/import_data_deploy savior@194.163.162.165 "echo OK"`

### Deploy corre mas healthcheck falha

- SSH ao VPS: `ssh savior@194.163.162.165`
- Ver logs do container: `docker logs ids-api -f`
- Ver estado dos containers: `docker ps -a | grep ids-`
- O rollback automático da pipeline deve ter revertido para a imagem anterior.

### Ver o que está a correr

    docker ps | grep ids-
    docker logs ids-api --tail 100
    docker logs ids-postgres --tail 50
    docker logs ids-redis --tail 50
