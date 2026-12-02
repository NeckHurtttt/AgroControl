-- V18 — Lo que se mueve en el campo además de los insumos: máquinas propias (horas, diésel, mantenimiento),
-- personal por jornal, contratistas con saldo por pagar y el presupuesto de cada campaña.
-- Todo con id_empresa + RLS, igual que V17.

CREATE TABLE agrocontrol.maquina (
    id_maquina           bigserial PRIMARY KEY,
    nombre               varchar(80) NOT NULL,
    tipo                 varchar(20) NOT NULL CHECK (tipo IN ('TRACTOR','COSECHADORA','PULVERIZADORA','SEMBRADORA','CAMION','CAMIONETA','OTRO')),
    marca                varchar(60),
    modelo               varchar(60),
    anio                 integer CHECK (anio BETWEEN 1950 AND 2100),
    horometro            numeric(10,1) NOT NULL DEFAULT 0 CHECK (horometro >= 0),
    -- Costo de operar una hora sin contar el diésel (depreciación, operador, desgaste); opcional
    costo_hora_bs        numeric(12,2) CHECK (costo_hora_bs >= 0),
    intervalo_mant_horas numeric(8,1) NOT NULL DEFAULT 250 CHECK (intervalo_mant_horas > 0),
    ultimo_mant_horas    numeric(10,1) NOT NULL DEFAULT 0,
    activa               boolean NOT NULL DEFAULT true,
    id_empresa           integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);

CREATE TABLE agrocontrol.uso_maquina (
    id_uso         bigserial PRIMARY KEY,
    id_maquina     bigint NOT NULL REFERENCES agrocontrol.maquina (id_maquina) ON DELETE CASCADE,
    id_campana     integer REFERENCES agrocontrol.campana (id_campana),
    fecha          date NOT NULL DEFAULT CURRENT_DATE,
    horas          numeric(8,1) NOT NULL CHECK (horas > 0),
    hectareas      numeric(10,2) CHECK (hectareas > 0),
    diesel_l       numeric(10,2) CHECK (diesel_l > 0),
    -- Salida del almacén que descontó ese diésel (si se cargó desde el tanque propio)
    id_movimiento  integer REFERENCES agrocontrol.movimiento_insumo (id_movimiento),
    tarea          varchar(120),
    operador       varchar(100),
    id_usuario     integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario),
    id_empresa     integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);

CREATE TABLE agrocontrol.mantenimiento (
    id_mantenimiento bigserial PRIMARY KEY,
    id_maquina       bigint NOT NULL REFERENCES agrocontrol.maquina (id_maquina) ON DELETE CASCADE,
    fecha            date NOT NULL DEFAULT CURRENT_DATE,
    horometro        numeric(10,1) NOT NULL CHECK (horometro >= 0),
    tipo             varchar(12) NOT NULL CHECK (tipo IN ('PREVENTIVO','CORRECTIVO')),
    descripcion      varchar(200) NOT NULL,
    costo_bs         numeric(12,2) CHECK (costo_bs >= 0),
    id_usuario       integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario),
    id_empresa       integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);

CREATE TABLE agrocontrol.trabajador (
    id_trabajador  bigserial PRIMARY KEY,
    nombre         varchar(100) NOT NULL,
    ci             varchar(20),
    telefono       varchar(30),
    tarifa_dia_bs  numeric(10,2) NOT NULL CHECK (tarifa_dia_bs >= 0),
    activo         boolean NOT NULL DEFAULT true,
    id_empresa     integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);

CREATE TABLE agrocontrol.jornal (
    id_jornal      bigserial PRIMARY KEY,
    id_trabajador  bigint NOT NULL REFERENCES agrocontrol.trabajador (id_trabajador) ON DELETE CASCADE,
    id_campana     integer REFERENCES agrocontrol.campana (id_campana),
    fecha          date NOT NULL DEFAULT CURRENT_DATE,
    dias           numeric(5,2) NOT NULL CHECK (dias > 0),
    tarea          varchar(120),
    -- Se guarda el monto: si después cambia la tarifa, lo trabajado no cambia
    monto_bs       numeric(12,2) NOT NULL CHECK (monto_bs >= 0),
    pagado         boolean NOT NULL DEFAULT false,
    id_usuario     integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario),
    id_empresa     integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);

CREATE TABLE agrocontrol.contratista (
    id_contratista bigserial PRIMARY KEY,
    nombre         varchar(120) NOT NULL,
    telefono       varchar(30),
    servicio       varchar(120),
    id_empresa     integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);

CREATE TABLE agrocontrol.servicio_contratista (
    id_servicio    bigserial PRIMARY KEY,
    id_contratista bigint NOT NULL REFERENCES agrocontrol.contratista (id_contratista) ON DELETE CASCADE,
    id_campana     integer REFERENCES agrocontrol.campana (id_campana),
    fecha          date NOT NULL DEFAULT CURRENT_DATE,
    descripcion    varchar(150) NOT NULL,
    hectareas      numeric(10,2) CHECK (hectareas > 0),
    monto_bs       numeric(14,2) NOT NULL CHECK (monto_bs > 0),
    pagado_bs      numeric(14,2) NOT NULL DEFAULT 0 CHECK (pagado_bs >= 0),
    id_usuario     integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario),
    id_empresa     integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa),
    CONSTRAINT servicio_pagado_check CHECK (pagado_bs <= monto_bs)
);

CREATE TABLE agrocontrol.presupuesto_campana (
    id_campana  integer NOT NULL REFERENCES agrocontrol.campana (id_campana) ON DELETE CASCADE,
    rubro       varchar(20) NOT NULL CHECK (rubro IN ('INSUMOS','MAQUINARIA','MANO_DE_OBRA','CONTRATISTA','ARRIENDO','FLETE','OTROS')),
    monto_bs    numeric(14,2) NOT NULL CHECK (monto_bs >= 0),
    id_empresa  integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa),
    PRIMARY KEY (id_campana, rubro)
);

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['maquina', 'uso_maquina', 'mantenimiento', 'trabajador', 'jornal', 'contratista',
                             'servicio_contratista', 'presupuesto_campana']
    LOOP
        EXECUTE format('CREATE INDEX %I ON agrocontrol.%I (id_empresa)', 'idx_' || t || '_empresa', t);
        EXECUTE format('ALTER TABLE agrocontrol.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY por_empresa ON agrocontrol.%I TO agrocontrol_app
                            USING (id_empresa = agrocontrol.empresa_actual())
                            WITH CHECK (id_empresa = agrocontrol.empresa_actual())', t);
    END LOOP;
END $$;
CREATE INDEX idx_uso_maquina_campana ON agrocontrol.uso_maquina (id_campana);
CREATE INDEX idx_jornal_campana ON agrocontrol.jornal (id_campana);
CREATE INDEX idx_servicio_campana ON agrocontrol.servicio_contratista (id_campana);
