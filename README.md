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

O Express serve `frontend/public` e mantém os endpoints atuais sob `/api/usuarios`.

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

Para criar o banco e suas tabelas, execute a partir da pasta `backend`:

```bash
mysql -u root -p < database/banco.sql
```

Depois, inicie a aplicação:

```bash
npm start
```

A aplicação fica em `http://localhost:3300`. O CSS, JavaScript e imagens são servidos em `/css/style.css`, `/js/app.js` e `/imagens/`. O servidor verifica a conexão MySQL ao iniciar; sem credenciais válidas, a interface ainda pode ser carregada, mas as rotas que dependem do banco não funcionarão.

## Endpoints existentes

- `POST /api/usuarios/cadastro`
- `POST /api/usuarios/login`
- `GET /api/usuarios/:id`
- `PUT /api/usuarios/:id` (autenticado)
- `GET /api/usuarios?busca=...`
- `GET /api/usuarios/teste-protegido` (autenticado)
