'use strict';

const medios = ['EFECTIVO', 'TRANSFERENCIA'];
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

function importeValido(monto) {
    return typeof monto === 'number' && Number.isFinite(monto) &&
        monto >= 0 && monto < 1e10 && Number(monto.toFixed(2)) === monto;
}

function registrarClaseUnica(app, db, requerirAdmin, requerirAdminPrincipal) {
    app.get('/clase-unica/precio', requerirAdmin, async (req, res) => {
        const { rows } = await db.query(
            'SELECT monto FROM booty_clase_unica_precios WHERE gym_id = $1',
            [req.admin.gym_id]
        );
        res.json({ monto: Number(rows[0]?.monto ?? 0) });
    });

    app.put('/clase-unica/precio', requerirAdmin, requerirAdminPrincipal, async (req, res) => {
        const { monto } = req.body ?? {};
        if (!importeValido(monto)) return res.status(400).json({ error: 'Ingresá un importe válido.' });
        await db.query(
            `INSERT INTO booty_clase_unica_precios (gym_id, monto) VALUES ($1, $2)
             ON CONFLICT (gym_id) DO UPDATE SET monto = EXCLUDED.monto`,
            [req.admin.gym_id, monto]
        );
        res.json({ monto });
    });

    app.post('/clase-unica/cobros', requerirAdmin, async (req, res) => {
        const { operation_id, clienta_id, visitante, medio_pago, transferencia_verificada, monto } = req.body ?? {};
        const socio = clienta_id == null ? null : String(clienta_id);
        const nombre = typeof visitante === 'string' ? visitante.trim() : '';
        if (!uuid.test(operation_id ?? '') || !medios.includes(medio_pago) ||
            (medio_pago === 'TRANSFERENCIA' && transferencia_verificada !== true) ||
            !importeValido(monto) || monto === 0 ||
            (socio === null ? !nombre || nombre.length > 160 : !/^[1-9]\d{0,17}$/.test(socio) || nombre)) {
            return res.status(400).json({ error: 'Revisá la persona, el importe y el medio de pago.' });
        }

        const { gym_id: gym, username } = req.admin;
        const client = await db.connect();
        try {
            await client.query('BEGIN');
            await client.query("SELECT pg_advisory_xact_lock(hashtextextended('booty-clase:' || $1::text || ':' || $2::uuid::text, 0))", [gym, operation_id]);
            const previo = await client.query(
                'SELECT id, monto, medio_pago FROM booty_clase_unica_cobros WHERE gym_id = $1 AND operacion_id = $2',
                [gym, operation_id]
            );
            let cobro = previo.rows[0];
            if (!cobro) {
                const { rows } = await client.query(
                    `INSERT INTO booty_clase_unica_cobros
                        (gym_id, operacion_id, clienta_id, nombre_completo, monto, medio_pago, usuario_registro)
                     SELECT p.gym_id, $2, $3, CASE WHEN $3::bigint IS NULL THEN $4
                            ELSE concat_ws(' ', c.nombre, c.apellido) END, p.monto, $5, $6
                     FROM booty_clase_unica_precios p
                     LEFT JOIN clientas c ON c.gym_id = p.gym_id AND c.id = $3 AND c.activa
                     WHERE p.gym_id = $1 AND p.monto = $7 AND p.monto > 0
                         AND ($3::bigint IS NULL OR c.id IS NOT NULL)
                     RETURNING id, monto, medio_pago`,
                    [gym, operation_id, socio, nombre, medio_pago, username || 'Admin', monto]
                );
                cobro = rows[0];
            }
            await client.query('COMMIT');
            if (!cobro) return res.status(409).json({ error: 'Cambió el precio o la socia ya no está activa. Volvé a abrir el cobro.' });
            res.status(previo.rows.length ? 200 : 201).json({ cobro });
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    });

    app.get('/clase-unica/cobros', requerirAdmin, async (req, res) => {
        const { rows } = await db.query(
            `SELECT id, nombre_completo, monto, medio_pago, usuario_registro, fecha_pago, 'Clase única' AS concepto
             FROM booty_clase_unica_cobros
             WHERE gym_id = $1 AND fecha_pago >= date_trunc('day', now(), 'America/Argentina/Buenos_Aires')
             ORDER BY fecha_pago DESC, id DESC`,
            [req.admin.gym_id]
        );
        res.json(rows);
    });
}

module.exports = registrarClaseUnica;
