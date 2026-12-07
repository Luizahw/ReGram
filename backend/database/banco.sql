CREATE DATABASE IF NOT EXISTS socialgram
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE socialgram;

CREATE TABLE IF NOT EXISTS usuarios (
  id_usuario INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  username VARCHAR(30) NOT NULL,
  email VARCHAR(255) NOT NULL,
  senha VARCHAR(255) NOT NULL,
  bio TEXT NULL,
  foto_perfil VARCHAR(2048) NULL,
  data_cadastro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario),
  UNIQUE KEY uq_usuarios_username (username),
  UNIQUE KEY uq_usuarios_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS posts (
  id_post INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NOT NULL,
  legenda TEXT NULL,
  imagem VARCHAR(2048) NOT NULL,
  data_publicacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_post),
  KEY idx_posts_id_usuario (id_usuario),
  CONSTRAINT fk_posts_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS curtidas (
  id_curtida INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NOT NULL,
  id_post INT UNSIGNED NOT NULL,
  data_curtida TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_curtida),
  UNIQUE KEY uq_curtidas_usuario_post (id_usuario, id_post),
  KEY idx_curtidas_id_post (id_post),
  CONSTRAINT fk_curtidas_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_curtidas_post
    FOREIGN KEY (id_post) REFERENCES posts (id_post)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS comentarios (
  id_comentario INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NOT NULL,
  id_post INT UNSIGNED NOT NULL,
  comentario TEXT NOT NULL,
  data_comentario TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_comentario),
  KEY idx_comentarios_id_usuario (id_usuario),
  KEY idx_comentarios_id_post (id_post),
  CONSTRAINT fk_comentarios_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_comentarios_post
    FOREIGN KEY (id_post) REFERENCES posts (id_post)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS seguidores (
  id_seguidor INT UNSIGNED NOT NULL,
  id_seguindo INT UNSIGNED NOT NULL,
  data_seguimento TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_seguidor, id_seguindo),
  KEY idx_seguidores_id_seguindo (id_seguindo),
  CONSTRAINT chk_seguidores_nao_seguir_a_si_mesmo
    CHECK (id_seguidor <> id_seguindo),
  CONSTRAINT fk_seguidores_seguidor
    FOREIGN KEY (id_seguidor) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_seguidores_seguindo
    FOREIGN KEY (id_seguindo) REFERENCES usuarios (id_usuario)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stories (
  id_story INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NOT NULL,
  imagem VARCHAR(2048) NOT NULL,
  data_criacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expira_em TIMESTAMP NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL 24 HOUR),
  PRIMARY KEY (id_story), KEY idx_stories_expira (expira_em), KEY idx_stories_usuario (id_usuario),
  CONSTRAINT fk_stories_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stories_visualizados (
  id_story INT UNSIGNED NOT NULL, id_usuario INT UNSIGNED NOT NULL,
  data_visualizacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_story,id_usuario),
  CONSTRAINT fk_story_view_story FOREIGN KEY (id_story) REFERENCES stories(id_story) ON DELETE CASCADE,
  CONSTRAINT fk_story_view_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS salvos (
  id_usuario INT UNSIGNED NOT NULL, id_post INT UNSIGNED NOT NULL,
  data_salvo TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario,id_post), KEY idx_salvos_post (id_post),
  CONSTRAINT fk_salvos_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_salvos_post FOREIGN KEY (id_post) REFERENCES posts(id_post) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS conversas (
  id_conversa INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario_1 INT UNSIGNED NOT NULL, id_usuario_2 INT UNSIGNED NOT NULL,
  data_criacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_conversa), UNIQUE KEY uq_conversa_participantes (id_usuario_1,id_usuario_2),
  CONSTRAINT chk_conversa_ordem CHECK (id_usuario_1 < id_usuario_2),
  CONSTRAINT fk_conversa_usuario1 FOREIGN KEY (id_usuario_1) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_conversa_usuario2 FOREIGN KEY (id_usuario_2) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS mensagens (
  id_mensagem INT UNSIGNED NOT NULL AUTO_INCREMENT, id_conversa INT UNSIGNED NOT NULL,
  id_remetente INT UNSIGNED NOT NULL, texto TEXT NOT NULL,
  data_envio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, lida_em TIMESTAMP NULL,
  PRIMARY KEY (id_mensagem), KEY idx_mensagem_conversa_data (id_conversa,data_envio),
  CONSTRAINT fk_mensagem_conversa FOREIGN KEY (id_conversa) REFERENCES conversas(id_conversa) ON DELETE CASCADE,
  CONSTRAINT fk_mensagem_remetente FOREIGN KEY (id_remetente) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notificacoes (
  id_notificacao INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NOT NULL, id_ator INT UNSIGNED NOT NULL,
  tipo ENUM('curtida','comentario','seguidor') NOT NULL,
  id_post INT UNSIGNED NULL, id_comentario INT UNSIGNED NULL,
  lida TINYINT(1) NOT NULL DEFAULT 0, data_criacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_notificacao), KEY idx_notificacoes_usuario (id_usuario,lida,data_criacao),
  CONSTRAINT fk_notificacao_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_notificacao_ator FOREIGN KEY (id_ator) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_notificacao_post FOREIGN KEY (id_post) REFERENCES posts(id_post) ON DELETE CASCADE,
  CONSTRAINT fk_notificacao_comentario FOREIGN KEY (id_comentario) REFERENCES comentarios(id_comentario) ON DELETE CASCADE
) ENGINE=InnoDB;
