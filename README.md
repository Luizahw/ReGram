# Regram

Estrutura inicial da aplicação educacional Regram, preparada com HTML5, CSS3, JavaScript, Node.js e Express. A configuração para MySQL está reservada para uma etapa futura; ainda não há conexão com banco de dados.

## Requisitos

- Node.js e npm instalados

## Como executar

Na pasta do projeto, instale as dependências e inicie o servidor:

```bash
npm install
npm start
```

O servidor usa a porta `3300`:

- `http://localhost:3300/` retorna uma mensagem JSON indicando que a API Regram está funcionando.
- `http://localhost:3300/index.html` exibe a página inicial do Regram.

O arquivo `.env.example` documenta as variáveis previstas para uso futuro. Nesta etapa, o servidor não carrega essas variáveis nem se conecta ao banco de dados.
