# ReGram

Aplicação web educacional organizada em duas partes: interface estática em `frontend/` e API Node.js/Express em `backend/`.

## Estrutura

```text
ReGram/
├── frontend/
│   └── public/
│       ├── index.html
│       ├── css/style.css
│       ├── js/app.js
│       └── imagens/favicon.svg
├── backend/
│   ├── config/database.js
│   ├── routes/usuariosRoutes.js
│   ├── controllers/usuariosController.js
│   ├── middlewares/authMiddleware.js
│   ├── database/banco.sql
│   ├── server.js
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
├── .gitignore
└── README.md
```

O Express serve `frontend/public`. A interface usa HTML, CSS e JavaScript sem framework e consome a API REST com JWT.

## Requisitos

- Node.js e npm
- MySQL para usar as rotas que consultam dados

## Preparar e iniciar

No terminal, a partir da raiz do repositório:

```bash
cd backend
npm install
```

Copie `backend/.env.example` para `backend/.env` e configure os dados do seu MySQL e um valor privado para `JWT_SECRET`. O arquivo `.env` é ignorado pelo Git.

Para criar um banco novo e suas tabelas, execute a partir da pasta `backend`:

```bash
mysql -u root -p < database/banco.sql
```

Se o banco já contém usuários ou publicações, não execute uma instalação do zero. Selecione o banco configurado em `DB_NAME` e aplique somente as tabelas sociais ausentes:

```bash
mysql -u root -p NOME_DO_BANCO < database/migracao-social.sql
```

A migração é aditiva: cria seguidores, stories, visualizações, salvos, conversas, mensagens e notificações com `CREATE TABLE IF NOT EXISTS`. Ela preserva as tabelas e os registros existentes. O diretório `frontend/public/uploads` é criado automaticamente quando o servidor inicia.

Depois, inicie a aplicação:

```bash
npm start
```

A aplicação fica em `http://localhost:3300`. O CSS, JavaScript e imagens são servidos em `/css/style.css`, `/js/app.js` e `/imagens/`. O servidor verifica a conexão MySQL ao iniciar; sem credenciais válidas, a interface ainda pode ser carregada, mas as rotas que dependem do banco não funcionarão.

## Recursos

- Cadastro e login existentes, com bcrypt e JWT.
- Feed cronológico de publicações próprias e de perfis seguidos; exploração de publicações públicas.
- Upload de imagens JPG, PNG, WebP ou GIF (limite de 8 MB), legenda editável e exclusão pelo proprietário.
- Curtidas, comentários editáveis pelo autor e publicações salvas.
- Seguir e deixar de seguir; listas de seguidores e de perfis seguidos.
- Stories com expiração em 24 horas, marcação de visualização e exclusão pelo autor.
- Conversas privadas entre os dois participantes e notificações de curtida, comentário e novo seguidor.
- Interface responsiva com pesquisa, perfis, feed, explorar, mensagens e notificações.

## Endpoints

- `POST /api/usuarios/cadastro`
- `POST /api/usuarios/login`
- `GET /api/usuarios/:id`
- `PUT /api/usuarios/:id` (autenticado)
- `GET /api/usuarios?busca=...`
- `GET /api/usuarios/teste-protegido` (autenticado)
- `GET /api/usuarios/me` (perfil autenticado)
- `/api/posts`: listar feed, publicar (`multipart/form-data`, campos `imagem` e `legenda`), consultar, editar e excluir publicações; `/salvos` e `/usuario/:id`.
- `/api/social`: curtidas, comentários, relações de seguidores e notificações.
- `/api/stories`: publicar, listar, visualizar e excluir stories.
- `/api/mensagens`: iniciar conversas, listar histórico e enviar mensagens.

As rotas sociais exigem `Authorization: Bearer <token>`. Conversas e históricos só podem ser acessados pelos participantes; alterações em publicações e comentários só podem ser feitas por seus autores.
