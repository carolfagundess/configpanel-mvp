# MVP local: portal + painel + calendário

Requisito: Docker Desktop no Windows (ou Docker no Linux).

## Subir
```powershell
cd srv-local
docker compose up -d --build
```
Abra http://localhost:8080/

- `/` portal com os cards
- `/app/` painel CRC (baixado do GitHub, branch homolog, na hora do build)
- `/calendario/` calendário: qualquer um vê; "Entrar" libera criar/editar/excluir

Login local padrão: usuário `carol`, senha `senha-local-123`.
Para trocar, crie um arquivo `.env` ao lado do compose.yml:
```
ADMIN_USER=carol
ADMIN_PASS=uma-senha-forte
JWT_SECRET=um-texto-aleatorio-longo
```
e rode `docker compose up -d` de novo.

## Comandos úteis
- Ver logs: `docker compose logs -f`
- Parar: `docker compose down` (os eventos ficam no volume `cal-data`)
- Atualizar painel do GitHub: `docker compose build --no-cache painel; docker compose up -d`

## Como funciona
Caddy (porta 8080) roteia por caminho: `/app/*` → container painel, `/calendario/*` → container calendário (Node, sem dependências), resto → portal estático.
A API exige JWT (HS256, 1h) para POST/PUT/DELETE; GET é público. Na VM é o mesmo compose, só trocando a porta para 80.
