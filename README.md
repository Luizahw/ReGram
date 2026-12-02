# Regram

Aplicação educacional Regram, preparada com HTML5, CSS3, JavaScript, Node.js, Express e MySQL.

## Banco de dados

Com o MySQL instalado e em execução, abra um terminal na pasta do projeto e execute o script:

```bash
mysql -u root -p < banco.sql
```

O comando solicitará a senha do usuário MySQL. O script cria o banco `socialgram` e suas tabelas. A restrição `CHECK` que impede seguir a si mesmo requer MySQL 8.0.16 ou superior.

## Configuração e execução

Instale as dependências:

```bash
npm install
```

Copie `.env.example` para `.env` e configure os dados do MySQL:

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=sua_senha_mysql
DB_NAME=socialgram
JWT_SECRET=
PORT=3300
```

Preencha `DB_PASSWORD` com a senha do seu usuário MySQL. `JWT_SECRET` permanece reservado para uso futuro. O `.env` é ignorado pelo Git.

Inicie o servidor:

```bash
npm start
```

Na inicialização, o servidor testa a conexão com o banco e só começa a atender requisições se a conexão funcionar. A rota `http://localhost:3300/` retorna uma mensagem JSON indicando que a API Regram está funcionando; `http://localhost:3300/index.html` exibe a página inicial.
