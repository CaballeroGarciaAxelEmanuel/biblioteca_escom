// backend/routes/quejas.js
const express = require('express');
const router = express.Router();
const db = require('../database/connection');

// ============================================
// 1. OBTENER TODAS LAS QUEJAS Y SUGERENCIAS
// ============================================
router.get('/', async (req, res) => {
    try {
        const [quejas] = await db.promise().query(`
            SELECT 
                q.*,
                u.nombre as usuario_nombre,
                u.email as usuario_email,
                u.rol as usuario_rol
            FROM quejas_sugerencias q
            JOIN usuarios u ON q.usuario_id = u.id
            ORDER BY q.fecha DESC
        `);
        
        res.json({
            success: true,
            quejas: quejas
        });
        
    } catch (error) {
        console.error('Error obteniendo quejas:', error);
        res.status(500).json({
            success: false,
            error: 'Error obteniendo quejas y sugerencias'
        });
    }
});

// ============================================
// 2. OBTENER ESTADÍSTICAS
// ============================================
router.get('/estadisticas', async (req, res) => {
    try {
        const [stats] = await db.promise().query(`
            SELECT 
                COUNT(*) as total,
                SUM(CASE WHEN tipo = 'QUEJA' THEN 1 ELSE 0 END) as total_quejas,
                SUM(CASE WHEN tipo = 'SUGERENCIA' THEN 1 ELSE 0 END) as total_sugerencias,
                SUM(CASE WHEN tipo = 'FELICITACION' THEN 1 ELSE 0 END) as total_felicitaciones,
                SUM(CASE WHEN leido = TRUE THEN 1 ELSE 0 END) as leidas,
                SUM(CASE WHEN leido = FALSE THEN 1 ELSE 0 END) as no_leidas,
                SUM(CASE WHEN respuesta IS NOT NULL THEN 1 ELSE 0 END) as respondidas
            FROM quejas_sugerencias
        `);
        
        res.json({
            success: true,
            estadisticas: stats[0]
        });
        
    } catch (error) {
        console.error('Error obteniendo estadísticas:', error);
        res.status(500).json({
            success: false,
            error: 'Error obteniendo estadísticas'
        });
    }
});

// ============================================
// 3. FILTRAR QUEJAS/SUGERENCIAS
// ============================================
router.get('/filtrar', async (req, res) => {
    const { tipo, leido } = req.query;
    
    try {
        let query = `
            SELECT 
                q.*,
                u.nombre as usuario_nombre,
                u.email as usuario_email,
                u.rol as usuario_rol
            FROM quejas_sugerencias q
            JOIN usuarios u ON q.usuario_id = u.id
            WHERE 1=1
        `;
        
        const params = [];
        
        if (tipo && tipo !== '') {
            query += ` AND q.tipo = ?`;
            params.push(tipo);
        }
        
        if (leido !== undefined && leido !== '') {
            query += ` AND q.leido = ?`;
            params.push(leido === 'true' || leido === '1' ? 1 : 0);
        }
        
        query += ` ORDER BY q.fecha DESC`;
        
        const [quejas] = await db.promise().query(query, params);
        
        res.json({
            success: true,
            quejas: quejas
        });
        
    } catch (error) {
        console.error('Error filtrando quejas:', error);
        res.status(500).json({
            success: false,
            error: 'Error filtrando quejas y sugerencias'
        });
    }
});

// ============================================
// 4. OBTENER DETALLE DE UNA QUEJA
// ============================================
router.get('/:id', async (req, res) => {
    const quejaId = req.params.id;
    
    try {
        const [queja] = await db.promise().query(`
            SELECT 
                q.*,
                u.nombre as usuario_nombre,
                u.email as usuario_email,
                u.rol as usuario_rol,
                u.tiene_membresia
            FROM quejas_sugerencias q
            JOIN usuarios u ON q.usuario_id = u.id
            WHERE q.id = ?
        `, [quejaId]);
        
        if (queja.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Queja o sugerencia no encontrada'
            });
        }
        
        res.json({
            success: true,
            queja: queja[0]
        });
        
    } catch (error) {
        console.error('Error obteniendo detalle de queja:', error);
        res.status(500).json({
            success: false,
            error: 'Error obteniendo detalle'
        });
    }
});

// ============================================
// 5. MARCAR COMO LEÍDA
// ============================================
router.patch('/:id/marcar-leida', async (req, res) => {
    const quejaId = req.params.id;
    
    try {
        const [result] = await db.promise().query(`
            UPDATE quejas_sugerencias 
            SET leido = TRUE
            WHERE id = ?
        `, [quejaId]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                error: 'Queja o sugerencia no encontrada'
            });
        }
        
        res.json({
            success: true,
            message: 'Marcada como leída correctamente'
        });
        
    } catch (error) {
        console.error('Error marcando como leída:', error);
        res.status(500).json({
            success: false,
            error: 'Error al marcar como leída'
        });
    }
});

// ============================================
// 6. RESPONDER QUEJA/SUGERENCIA
// ============================================
router.patch('/:id/responder', async (req, res) => {
    const quejaId = req.params.id;
    const { respuesta } = req.body;
    
    if (!respuesta || respuesta.trim() === '') {
        return res.status(400).json({
            success: false,
            error: 'La respuesta no puede estar vacía'
        });
    }
    
    try {
        const [result] = await db.promise().query(`
            UPDATE quejas_sugerencias 
            SET respuesta = ?,
                fecha_respuesta = NOW(),
                leido = TRUE
            WHERE id = ?
        `, [respuesta, quejaId]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                error: 'Queja o sugerencia no encontrada'
            });
        }
        
        res.json({
            success: true,
            message: 'Respuesta registrada correctamente'
        });
        
    } catch (error) {
        console.error('Error respondiendo queja:', error);
        res.status(500).json({
            success: false,
            error: 'Error al guardar la respuesta'
        });
    }
});

// ============================================
// 7. ELIMINAR QUEJA/SUGERENCIA (OPCIONAL)
// ============================================
router.delete('/:id', async (req, res) => {
    const quejaId = req.params.id;
    
    try {
        const [result] = await db.promise().query(`
            DELETE FROM quejas_sugerencias 
            WHERE id = ?
        `, [quejaId]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                error: 'Queja o sugerencia no encontrada'
            });
        }
        
        res.json({
            success: true,
            message: 'Eliminada correctamente'
        });
        
    } catch (error) {
        console.error('Error eliminando queja:', error);
        res.status(500).json({
            success: false,
            error: 'Error al eliminar'
        });
    }
});

// ============================================
// 8. CREAR NUEVA QUEJA/SUGERENCIA (PARA PRUEBAS)
// ============================================
router.post('/', async (req, res) => {
    const { usuario_id, tipo, mensaje } = req.body;
    
    // Validaciones
    if (!usuario_id || !tipo || !mensaje) {
        return res.status(400).json({
            success: false,
            error: 'Faltan campos requeridos: usuario_id, tipo, mensaje'
        });
    }
    
    if (!['QUEJA', 'SUGERENCIA', 'FELICITACION'].includes(tipo)) {
        return res.status(400).json({
            success: false,
            error: 'Tipo inválido. Debe ser: QUEJA, SUGERENCIA o FELICITACION'
        });
    }
    
    try {
        const [result] = await db.promise().query(`
            INSERT INTO quejas_sugerencias (usuario_id, tipo, mensaje)
            VALUES (?, ?, ?)
        `, [usuario_id, tipo, mensaje]);
        
        res.json({
            success: true,
            message: 'Queja/Sugerencia registrada correctamente',
            id: result.insertId
        });
        
    } catch (error) {
        console.error('Error creando queja:', error);
        res.status(500).json({
            success: false,
            error: 'Error al registrar queja/sugerencia'
        });
    }
});

module.exports = router;