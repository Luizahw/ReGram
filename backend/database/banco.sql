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
