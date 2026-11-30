// 1. Aseguramos el espacio de nombres
window.GymApp = window.GymApp || {};

// 2. Definimos la lógica de inicio (INTEGRACIÓN CON BD)
window.GymApp.init = async function() {
    window.GymApp.config = {
        pagosConfig: { montoCuota: 0, interesPorcentaje: 0 }, // Se actualizará desde la BD
        horarios: ['07:00 - 08:00', '08:00 - 09:00', '09:00 - 10:00', '10:00 - 11:00', '13:00 - 14:00', '14:00 - 15:00', '15:00 - 16:00', '17:00 - 18:00', '18:00 - 19:00', '19:00 - 20:00', '20:00 - 21:00']
    };

    try {
        // Obtenemos el gym_id guardado tras el login
      const token = localStorage.getItem('admin_token');

if (!token) {
    throw new Error('Sesión administrativa no encontrada');
}

// Conexión al backend multisucursal de Booty Gym
const response = await fetch(
    'https://booty-gym-backend-1.onrender.com/clientas',
    {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        }
    }
);
        
        if (response.ok) {
            const data = await response.json();
            window.GymApp.config.clientas = data;
            localStorage.setItem('listaClientas', JSON.stringify(data));
        } else {
            throw new Error('Servidor responde error');
        }
    } catch (error) {
        console.warn("Servidor inactivo para clientas, cargando datos desde almacenamiento local:", error);
        window.GymApp.config.clientas = JSON.parse(localStorage.getItem('listaClientas')) || [];
    }

    // --- CARGAR CONFIGURACIÓN GLOBAL DESDE POSTGRESQL ---
    try {
        const res = await fetch('https://booty-gym-backend-1.onrender.com/');
        const text = await res.text();
        // Intentar parsear a JSON de forma segura
        const data = text.startsWith('{') ? JSON.parse(text) : { message: text };
        console.log("Config cargada:", data);
    } catch (error) {
        console.warn("No se pudo cargar la config del servidor, usando respaldo local:", error);
    }
};

// 3. Ejecutamos el init
window.GymApp.init();

// --- INICIO DE SEGURIDAD Y LOGIN ---
setTimeout(() => {
    if (!window.GymApp.adminLogueado && window.GymApp.login) {
        document.getElementById('sidebar').style.display = 'none';
        window.GymApp.login.renderizar();
    }
}, 500);

// 4. Definimos la función de navegación
window.GymApp.cambiarVista = async function(vista) {
    if (!window.GymApp.adminLogueado) {
        document.getElementById('sidebar').style.display = 'none';
        window.GymApp.login.renderizar();
        return; 
    }

    const main = document.getElementById('app');
    
    switch(vista) {
        case 'CLIENTAS':
            main.innerHTML = `${window.GymApp.renderLogo()} <h2>Panel de Clientas</h2><div id="contenido-dinamico"></div><ul id="ul-clientas"></ul>`;
            window.GymApp.clientas.mostrarBajas = false;
            await window.GymApp.clientas.cargarDesdeServidor();
            break;
        case 'RUTINAS':
            main.innerHTML = `${window.GymApp.renderLogo()} <h2>Control de Horarios</h2><div id="dias-semana"></div><div id="detalle-horario"></div>`;
            window.GymApp.horarios.mostrarDias();
            break;
        case 'PAGOS':
            main.innerHTML = `${window.GymApp.renderLogo()}`;
            if (window.GymApp.pagos) window.GymApp.pagos.renderizarInterfaz();
            break;
        case 'CONFIG':
            try {
                const respuestaConfig = await fetch(`${window.GymApp.pagos.apiBase}/config`, {headers:window.GymApp.pagos.headersAdmin()});
                if (!respuestaConfig.ok) throw new Error('No se pudo cargar la configuración');
                const cfg = await respuestaConfig.json();
                window.GymApp.config.pagosConfig = {
                    monto2dias:Number(cfg.monto_2dias || cfg.monto_cuota || 0),
                    monto3dias:Number(cfg.monto_3dias || cfg.monto_cuota || 0),
                    monto4dias:Number(cfg.monto_4dias || cfg.monto_cuota || 0),
                    monto5dias:Number(cfg.monto_5dias || cfg.monto_cuota || 0),
                    interesPorcentaje:Number(cfg.interes || 0),
                    descuentoFamiliarPorcentaje:Number(cfg.descuento_familiar_porcentaje || 0)
                };
            } catch(e) { alert(e.message); break; }
            main.innerHTML = `
                ${window.GymApp.renderLogo()}
                <h2 style="color: #ff9a8b; text-align: center;">Configuración de Pagos</h2>
                <div style="max-width: 350px; margin: 20px auto; background: rgba(20,20,20,0.85); padding: 20px; border-radius: 15px; border: 1px solid #333; color: #fff;">
                    <label>Monto 2 Días ($):</label>
                    <input type="number" id="in-monto-2dias" value="${window.GymApp.config.pagosConfig.monto2dias || ''}" style="width:100%; margin-bottom:10px; padding:8px; background:#111; color:#fff; border:1px solid #444;">
                    
                    <label>Monto 3 Días ($):</label>
                    <input type="number" id="in-monto-3dias" value="${window.GymApp.config.pagosConfig.monto3dias || ''}" style="width:100%; margin-bottom:10px; padding:8px; background:#111; color:#fff; border:1px solid #444;">
                    
                    <label>Monto 4 Días ($):</label>
                    <input type="number" id="in-monto-4dias" value="${window.GymApp.config.pagosConfig.monto4dias || ''}" style="width:100%; margin-bottom:10px; padding:8px; background:#111; color:#fff; border:1px solid #444;">
                    
                    <label>Monto 5 Días ($):</label>
                    <input type="number" id="in-monto-5dias" value="${window.GymApp.config.pagosConfig.monto5dias || ''}" style="width:100%; margin-bottom:10px; padding:8px; background:#111; color:#fff; border:1px solid #444;">

                    <label>Descuento familiar (%):</label>
                    <input type="number" id="in-descuento-familiar" min="0" max="100" step="0.01" value="${window.GymApp.config.pagosConfig.descuentoFamiliarPorcentaje || 0}" style="width:100%; margin-bottom:10px; padding:8px; background:#111; color:#fff; border:1px solid #444;">
                    <p style="font-size:0.85em; color:#aaa;">Para las clientas con descuento familiar activo. Al cambiarlo se actualizan las cuotas pendientes de este mes; los pagos y meses anteriores se conservan. El interés se calcula sobre la cuota con descuento.</p>
                    <label>Interés (%):</label>
                    <input type="number" id="in-interes" value="${window.GymApp.config.pagosConfig.interesPorcentaje || ''}" style="width:100%; margin-bottom:20px; padding:8px; background:#111; color:#fff; border:1px solid #444;">
                    
                    <button onclick="window.GymApp.pagos.guardarConfig()" style="width:100%; padding:10px; background:#ff9a8b; border:none; border-radius:5px; font-weight:bold; cursor:pointer;">GUARDAR CAMBIOS</button>

                    <div id="config-clase-unica" style="border-top:1px solid #444;margin-top:20px;padding-top:16px">
                        <label for="in-monto-clase-unica">Monto por clase única ($)</label>
                        <input type="number" id="in-monto-clase-unica" min="0" max="9999999999.99" step="0.01" required disabled
                            style="width:100%;box-sizing:border-box;margin:8px 0;padding:8px;background:#111;color:#fff;border:1px solid #444">
                        <p style="color:#aaa;font-size:.85em">Ingresá 0 para desactivar el cobro en esta sucursal.</p>
                        <button type="button" disabled style="width:100%; padding:10px; background:#ff9a8b; border:none; border-radius:5px; font-weight:bold; cursor:pointer;">Guardar monto de clase única</button>
                        <p role="status" aria-live="polite"></p>
                    </div>
                </div>`;
            window.GymApp.pagos.editarMontoClaseUnica(document.getElementById('config-clase-unica'));
            break;
        case 'BOOTY':
            if (window.GymApp.bootyclub) {
                window.GymApp.bootyclub.cargar();
            }
            break;
    }
};
// ============================================================
// SELECTOR DE SUCURSAL
// ============================================================

window.GymApp.inicializarSelectorSucursal = function() {

    const puedeCambiar =
        localStorage.getItem(
            'puede_cambiar_sucursal'
        ) === 'true';

    const gymActual =
        localStorage.getItem(
            'gym_id'
        );

    let gimnasios = [];

    try {

        gimnasios =
            JSON.parse(
                localStorage.getItem(
                    'gimnasios_autorizados'
                )
            ) || [];

    } catch (error) {

        console.error(
            'Error leyendo gimnasios autorizados:',
            error
        );

        gimnasios = [];
    }

    const container =
        document.getElementById(
            'selector-sucursal-container'
        );

    const selector =
        document.getElementById(
            'selector-sucursal'
        );

    if (!container || !selector) {
        return;
    }

    if (
        !puedeCambiar ||
        gimnasios.length <= 1
    ) {

        container.style.display =
            'none';

        return;
    }

    selector.innerHTML = '';

    gimnasios.forEach(gymId => {

        const option =
            document.createElement(
                'option'
            );

        option.value =
            gymId;

        if (gymId === 'BOOTY_GYM_001') {

            option.textContent =
                'Sucursal 1';

        } else if (
            gymId === 'BOOTY_GYM_002'
        ) {

            option.textContent =
                'Sucursal 2';

        } else {

            option.textContent =
                gymId;
        }

        if (gymId === gymActual) {
            option.selected = true;
        }

        selector.appendChild(
            option
        );
    });

    container.style.display =
        'block';
};


window.GymApp.cambiarSucursal = async function(nuevoGymId) {

    const gymActual =
        localStorage.getItem(
            'gym_id'
        );

    if (
        !nuevoGymId ||
        nuevoGymId === gymActual
    ) {
        return;
    }

    const token =
        localStorage.getItem(
            'admin_token'
        );

    if (!token) {

        alert(
            'La sesión administrativa no es válida.'
        );

        return;
    }

    try {

        const response =
            await fetch(
                'https://booty-gym-backend-1.onrender.com/cambiar-sucursal',
                {
                    method: 'POST',

                    headers: {
                        'Content-Type':
                            'application/json',

                        'Authorization':
                            `Bearer ${token}`
                    },

                    body: JSON.stringify({
                        gym_id:
                            nuevoGymId
                    })
                }
            );

        const data =
            await response.json();

        if (!response.ok || !data.success) {

            alert(
                data.message ||
                'No se pudo cambiar de sucursal.'
            );

            window.GymApp.inicializarSelectorSucursal();

            return;
        }

        localStorage.setItem(
            'gym_id',
            data.gym_id
        );

        localStorage.setItem(
            'admin_token',
            data.token
        );

        /*
         * Evitamos arrastrar clientas de la
         * sucursal anterior desde localStorage.
         */
        localStorage.removeItem(
            'listaClientas'
        );

        window.location.reload();

    } catch (error) {

        console.error(
            'Error al cambiar de sucursal:',
            error
        );

        alert(
            'No se pudo conectar con el servidor.'
        );

        window.GymApp.inicializarSelectorSucursal();
    }
};
window.GymApp.renderLogo = function() {
    return `
        <div style="text-align: center; margin-bottom: 20px;">
            <img src="logo.png" style="width: 100px; height: 100px; border-radius: 50%; border: 2px solid #ff9a8b; box-shadow: 0 0 15px rgba(255, 154, 139, 0.5);">
        </div>
    `;
};
// Mostrar el usuario al cargar la página
window.addEventListener('load', () => {

    const admin =
        localStorage.getItem('admin_user');

    const gymId =
        localStorage.getItem('gym_id');

    const token =
        localStorage.getItem('admin_token');

    const userDisplay =
        document.getElementById('user-display');

    const sidebar =
        document.getElementById('sidebar');

    if (admin && gymId && token) {

    window.GymApp.adminLogueado = true;

    if (sidebar) {
        sidebar.style.display = 'block';
    }

    if (userDisplay) {
        userDisplay.innerText =
            "Admin: " + admin;
    }

    window.GymApp.inicializarSelectorSucursal();

} else {

    window.GymApp.adminLogueado = false;

    if (sidebar) {
        sidebar.style.display = 'none';
    }
}
});
async function solicitarCodigoRecuperacion(username) {
    try {
        const respuesta = await fetch('https://booty-gym-backend-1.onrender.com/solicitar-codigo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: username })
        });

        const resultado = await respuesta.json();
        
        if (resultado.success) {
            alert("¡Código generado con éxito! Revisa la consola de tu servidor en Render para ver el código.");
        } else {
            alert(resultado.message);
        }
    } catch (error) {
        console.error("Error al conectar con el servidor:", error);
    }
}