// PASO 1: Pega tu URL de Apps Script (la 100% NUEVA que acabas de copiar)
const MI_BUZON_URL = "https://script.google.com/macros/s/AKfycbzRzTElyYlEyx9HZcalJeK8fvAS7llzer7ucsDMVkzz89KRSpETp1udfdE9GkAaxPvm/exec";

// ----- NO CAMBIES NADA DEBAJO DE ESTA LÍNEA -----

import React, { useState } from 'react';

// Definición de las líneas y máquinas
const machinesL1 = ["DEK", "TOPAZ X", "MG1", "MG8", "OVEN REFLOW", "AOI", "CONVEYOR"];
const machinesL2 = ["DEK", "TOPAZ X", "TOPAZ XII", "MG5", "OVEN REFLOW", "AOI", "CONVEYOR"];

const failTypes = [
  { icon: '⚠️', label: 'PROCESS FAILURE' },
  { icon: '🔧', label: 'MECHANICAL FAILURE' },
  { icon: '💻', label: 'PROGRAM CREATION' }
];

// Creación del estado inicial
const initialMachineStates = {};
[
  { linea: 'LINE 1', machines: machinesL1 },
  { linea: 'LINE 2', machines: machinesL2 }
].forEach(({ linea, machines }) => {
  machines.forEach((m, index) => {
    const id = `${linea}-${m}-${index}`;
    // ¡CAMBIO! Ahora guardamos el ID de la falla activa
    initialMachineStates[id] = { status: 'normal', currentFailureId: null, name: m, linea };
  });
});

// --- Estilos CSS (No cambian) ---
const styles = {
  container: {
    minHeight: '100vh',
    backgroundColor: '#f4f4f5',
    color: '#18181b',
    padding: '24px',
    fontFamily: 'sans-serif',
    width: '100vw',
    boxSizing: 'border-box',
  },
  header: {
    fontSize: '2rem',
    fontWeight: 'bold',
    marginBottom: '24px',
    textAlign: 'center',
  },
  lineContainer: { marginBottom: '80px' },
  lineHeader: {
    fontSize: '1.5rem',
    fontWeight: '600',
    marginBottom: '16px',
    textAlign: 'center',
  },
  machinesFlex: {
    display: 'flex',
    gap: '16px',
    flexWrap: 'wrap',
  },
  machineButton: {
    border: '1px solid #d4d4d8',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
    cursor: 'pointer',
    fontWeight: '500',
    fontSize: '1rem',
    flexGrow: 1,
    flexBasis: '150px',
    textAlign: 'center',
  },
  popupOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  popupContent: {
    backgroundColor: 'white',
    padding: '32px',
    borderRadius: '12px',
    boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
  },
  popupHeader: {
    fontSize: '1.25rem',
    fontWeight: 'bold',
    marginBottom: '16px',
    textAlign: 'center',
  },
  failButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minWidth: '250px',
    gap: '8px',
    border: '1px solid #d4d4d8',
    borderRadius: '8px',
    padding: '16px',
    marginBottom: '10px',
    cursor: 'pointer',
    backgroundColor: 'white',
    textAlign: 'center',
    color: '#000000',
    fontSize: '1rem',
  },
  closeButton: {
    marginTop: '24px',
    color: '#71717a',
    cursor: 'pointer',
    backgroundColor: 'transparent',
    border: 'none',
    fontSize: '1rem',
    width: '100%',
    textAlign: 'center',
  },
};
// --- FIN DE ESTILOS ---


export default function SMTLayout() {
  const [popupMachine, setPopupMachine] = useState(null);
  const [machineStates, setMachineStates] = useState(initialMachineStates);
  const [isSending, setIsSending] = useState(false);

  // =================================================================
  // --- ¡CAMBIO 1: handleMachineClick (para cerrar fallas)! ---
  // =================================================================
  const handleMachineClick = (linea, maquina, index) => {
    const id = `${linea}-${maquina}-${index}`;
    const machine = machineStates[id];

    if (machine.status === 'normal') {
      // 1. SI ESTÁ VERDE: Abre el popup para reportar una falla
      setPopupMachine(id);
    } else {
      // 2. SI ESTÁ ROJO: Resetea a verde Y envía el reporte de "END"
      
      // Obtenemos el "Número de Ticket" que vamos a cerrar
      const failureIdToClose = machine.currentFailureId;
      
      // Si no hay ticket (raro), simplemente resetea
      if (!failureIdToClose) {
         setMachineStates(prev => ({ ...prev, [id]: { ...prev[id], status: 'normal', currentFailureId: null } }));
         setPopupMachine(null);
         return; // Salimos
      }

      const eventPayload = {
        failureId: failureIdToClose, // <-- ¡El ID del ticket!
        accion: "END"                // <-- ¡La nueva acción!
      };

      // Reseteamos el estado visual a verde INMEDIATAMENTE
      setMachineStates(prev => ({
        ...prev,
        [id]: {
          ...prev[id],
          status: 'normal',
          currentFailureId: null // Limpiamos el ticket
        }
      }));
      setPopupMachine(null);

      // Ahora, enviamos el reporte de "END" a Google Sheets
      fetch(MI_BUZON_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(eventPayload)
      })
      .catch(error => {
        console.warn('Reporte de "END" enviado (modo no-cors), ignorando error.', error);
      });
    }
  };
  // =================================================================
  // --- FIN DE handleMachineClick ---
  // =M================================================================

  // =================================================================
  // --- ¡CAMBIO 2: handleFailSelection (para iniciar fallas)! ---
  // =================================================================
  const handleFailSelection = (machineId, failType) => {
    setIsSending(true);

    // 1. ¡Creamos el "Número de Ticket" único!
    const failureId = `${machineId}-${new Date().getTime()}`;

    const eventPayload = {
      failureId: failureId, // <-- ¡El ID del ticket!
      linea: machineStates[machineId].linea,
      maquina: machineStates[machineId].name,
      tipo_falla: failType.label,
      accion: "START" // <-- ¡La nueva acción!
    };

    // 2. "Actualización Optimista": Ponemos el botón en rojo
    // Y guardamos el "Número de Ticket" en el estado de la máquina
    setMachineStates(prev => ({
      ...prev,
      [machineId]: {
        ...prev[machineId],
        status: 'alert',
        currentFailureId: failureId // <-- ¡Guardamos el ticket!
      }
    }));
    
    // 3. Cerramos el popup
    setPopupMachine(null);
    setIsSending(false);

    // 4. "Dispara y Olvida": Enviamos los datos usando 'no-cors'.
    fetch(MI_BUZON_URL, {
      method: 'POST',
      mode: 'no-cors', 
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventPayload)
    })
    .catch(error => {
      console.warn('Reporte de "START" enviado (modo no-cors), ignorando error.', error);
    });
  };
  // =================================================================
  // --- FIN DE handleFailSelection ---
  // =================================================================

  const handleClosePopup = () => setPopupMachine(null);

  const getButtonStyles = (status) => {
    if (status === 'alert') return { ...styles.machineButton, backgroundColor: '#ef4444', color: 'white' };
    if (status === 'normal') return { ...styles.machineButton, backgroundColor: '#22c55e', color: 'white' };
    return { ...styles.machineButton, backgroundColor: 'white', color: 'black' };
  };

  const renderLine = (lineName, machines) => (
    <div style={styles.lineContainer}>
      <h2 style={styles.lineHeader}>{lineName}</h2>
      <div style={styles.machinesFlex}>
        {machines.map((m, index) => {
          const id = `${lineName}-${m}-${index}`;
          return (
            <button
              key={id}
              style={getButtonStyles(machineStates[id].status)}
              onClick={() => handleMachineClick(lineName, m, index)}
            >
              {m}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div style={styles.container}>
      <h1 style={styles.header}>SMT PRODUCTION PANEL</h1>

      {renderLine('LINE 1', machinesL1)}
      {renderLine('LINE 2', machinesL2)}

      {popupMachine && (
        <div style={styles.popupOverlay}>
          <div style={styles.popupContent}>
            <h3 style={styles.popupHeader}>{machineStates[popupMachine].name}</h3>
            <div>
              {failTypes.map((f) => (
                <button
                  key={f.label}
                  style={styles.failButton}
                  onClick={() => handleFailSelection(popupMachine, f)}
                  disabled={isSending}
                >
                  <span style={{ fontSize: '1.5rem', marginRight: '8px' }}>{f.icon}</span>
                  <span>{f.label}</span>
                </button>
              ))}
            </div>

            {isSending ? (
              <div style={{ marginTop: '20px', color: '#3b82f6' }}>SENDING REPORT...</div>
            ) : (
              <button style={styles.closeButton} onClick={handleClosePopup}>
                CLOSE
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
