-- V28: control de concurrencia optimista. Cada UPDATE sube la versión; editar con una versión vieja responde 409.
ALTER TABLE agrocontrol.predio ADD COLUMN version bigint NOT NULL DEFAULT 0;
ALTER TABLE agrocontrol.parcela ADD COLUMN version bigint NOT NULL DEFAULT 0;
