const { app, BrowserWindow, dialog } = require('electron');
const { createApp } = require('./server/app');
const path = require('path');

let hunted;

app.whenReady().then(async () => {

    // Iniciar el servidor del juego
    hunted = createApp({
        dataDir: path.join(app.getPath('userData'), 'data')
    });

    hunted.server.on('error', (error) => {
        dialog.showErrorBox('Error del servidor', error.message);
        app.quit();
    });

    await hunted.listen(3000, '0.0.0.0');

    // Crear la ventana del videojuego
    const ventana = new BrowserWindow({
        width: 1280,
        height: 720,
        title: 'HUNTED v10.0',
        autoHideMenuBar: true,
        backgroundColor: '#05131e',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    ventana.maximize();
    ventana.loadURL('http://localhost:3000');
});

app.on('window-all-closed', () => {
    app.quit();
});