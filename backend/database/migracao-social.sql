-- Migração aditiva de uma instalação anterior do ReGram.
-- Execute após selecionar/criar o banco Regram. Não remove tabelas ou registros.
USE Regram;

CREATE TABLE IF NOT EXISTS seguidores (
  id_seguidor INT UNSIGNED NOT NULL,
  id_seguindo INT UNSIGNED NOT NULL,
  data_seguimento TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_seguidor, id_seguindo),
  KEY idx_seguidores_id_seguindo (id_seguindo),
  CONSTRAINT chk_seguidores_nao_seguir_a_si_mesmo CHECK (id_seguidor <> id_seguindo),
  CONSTRAINT fk_seguidores_seguidor FOREIGN KEY (id_seguidor) REFERENCES usuarios (id_usuario) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_seguidores_seguindo FOREIGN KEY (id_seguindo) REFERENCES usuarios (id_usuario) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stories (
  id_story INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NOT NULL,
  imagem VARCHAR(2048) NOT NULL,
  data_criacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expira_em TIMESTAMP NOT NULL,
  PRIMARY KEY (id_story), KEY idx_stories_expira (expira_em), KEY idx_stories_usuario (id_usuario, expira_em),
  CONSTRAINT fk_stories_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS visualizacoes_stories (
  id_story INT UNSIGNED NOT NULL,
  id_usuario INT UNSIGNED NOT NULL,
  data_visualizacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_story, id_usuario), KEY idx_visualizacoes_usuario (id_usuario),
  CONSTRAINT fk_visualizacoes_story FOREIGN KEY (id_story) REFERENCES stories (id_story) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_visualizacoes_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS posts_salvos (
  id_usuario INT UNSIGNED NOT NULL,
  id_post INT UNSIGNED NOT NULL,
  data_salvo TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_usuario, id_post), KEY idx_posts_salvos_post (id_post),
  CONSTRAINT fk_posts_salvos_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_posts_salvos_post FOREIGN KEY (id_post) REFERENCES posts (id_post) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS conversas (
  id_conversa INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario_1 INT UNSIGNED NOT NULL,
  id_usuario_2 INT UNSIGNED NOT NULL,
  data_criacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_conversa), UNIQUE KEY uq_conversa_participantes (id_usuario_1, id_usuario_2),
  CONSTRAINT chk_conversa_usuarios_distintos CHECK (id_usuario_1 < id_usuario_2),
  CONSTRAINT fk_conversa_usuario1 FOREIGN KEY (id_usuario_1) REFERENCES usuarios (id_usuario) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_conversa_usuario2 FOREIGN KEY (id_usuario_2) REFERENCES usuarios (id_usuario) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mensagens (
  id_mensagem INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_conversa INT UNSIGNED NOT NULL,
  id_remetente INT UNSIGNED NOT NULL,
  texto TEXT NOT NULL,
  data_envio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  lida_em TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id_mensagem), KEY idx_mensagem_conversa_data (id_conversa, data_envio),
  CONSTRAINT fk_mensagem_conversa FOREIGN KEY (id_conversa) REFERENCES conversas (id_conversa) ON DELETE CASCADE,
  CONSTRAINT fk_mensagem_remetente FOREIGN KEY (id_remetente) REFERENCES usuarios (id_usuario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notificacoes (
  id_notificacao INT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_usuario INT UNSIGNED NOT NULL,
  id_ator INT UNSIGNED NOT NULL,
  tipo ENUM('curtida', 'comentario', 'seguidor') NOT NULL,
  id_post INT UNSIGNED NULL,
  id_comentario INT UNSIGNED NULL,
  lida TINYINT(1) NOT NULL DEFAULT 0,
  data_criacao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_notificacao), KEY idx_notificacoes_usuario (id_usuario, lida, data_criacao),
  CONSTRAINT fk_notificacao_usuario FOREIGN KEY (id_usuario) REFERENCES usuarios (id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_notificacao_ator FOREIGN KEY (id_ator) REFERENCES usuarios (id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_notificacao_post FOREIGN KEY (id_post) REFERENCES posts (id_post) ON DELETE CASCADE,
  CONSTRAINT fk_notificacao_comentario FOREIGN KEY (id_comentario) REFERENCES comentarios (id_comentario) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- As versões antigas usavam estes dois nomes. Copia os registros sem apagar os originais.
SET @has_old_story_views = (
  SELECT COUNT(*) FROM information_schema.tables
  WHERE table_schema = DATABASE() AND table_name = 'stories_visualizados'
);
SET @copy_old_story_views = IF(
  @has_old_story_views > 0,
  'INSERT IGNORE INTO visualizacoes_stories (id_story,id_usuario,data_visualizacao) SELECT id_story,id_usuario,data_visualizacao FROM stories_visualizados',
  'SELECT 1'
);
PREPARE copy_story_views_stmt FROM @copy_old_story_views;
EXECUTE copy_story_views_stmt;
DEALLOCATE PREPARE copy_story_views_stmt;

SET @has_old_saved_posts = (
  SELECT COUNT(*) FROM information_schema.tables
  WHERE table_schema = DATABASE() AND table_name = 'salvos'
);
SET @copy_old_saved_posts = IF(
  @has_old_saved_posts > 0,
  'INSERT IGNORE INTO posts_salvos (id_usuario,id_post,data_salvo) SELECT id_usuario,id_post,data_salvo FROM salvos',
  'SELECT 1'
);
PREPARE copy_saved_posts_stmt FROM @copy_old_saved_posts;
EXECUTE copy_saved_posts_stmt;
DEALLOCATE PREPARE copy_saved_posts_stmt;
