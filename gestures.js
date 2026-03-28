/**
 * NEURONÓMADA: EL LABERINTO 3D
 * AI Gesture Logic (Teachable Machine)
 */

const URL_MODEL = "https://teachablemachine.withgoogle.com/models/fj2NmeU5A/";

let model, webcam, labelContainer, maxPredictions;

// Iniciar cámara y modelo al cargar el script
async function initAI() {
    const modelURL = URL_MODEL + "model.json";
    const metadataURL = URL_MODEL + "metadata.json";

    try {
        // Cargar modelo
        model = await tmImage.load(modelURL, metadataURL);
        maxPredictions = model.getTotalClasses();

        // Configurar webcam
        const flip = true; 
        webcam = new tmImage.Webcam(200, 200, flip); 
        await webcam.setup(); // pedir acceso a cámara
        await webcam.play();
        window.requestAnimationFrame(loop);

        // Añadir canvas de la webcam al DOM
        document.getElementById("webcam-wrapper").appendChild(webcam.canvas);
        console.log("IA Lista y Cámara Iniciada");
    } catch (e) {
        console.error("Error al iniciar la IA:", e);
        document.getElementById('current-gesture').innerText = "ERROR DE CÁMARA";
        document.getElementById('current-gesture').style.color = "red";
    }
}

async function loop() {
    webcam.update(); // actualizar frame de webcam
    await predict();
    window.requestAnimationFrame(loop);
}

async function predict() {
    const prediction = await model.predict(webcam.canvas);
    let bestPrediction = { className: "neutral", probability: 0 };

    for (let i = 0; i < maxPredictions; i++) {
        const prob = prediction[i].probability.toFixed(2);
        if (prob > bestPrediction.probability) {
            bestPrediction = { className: prediction[i].className, probability: prob };
        }
    }

    // Solo actuar si la probabilidad es mayor al 85% para evitar ruidos
    if (bestPrediction.probability > 0.85) {
        processGesture(bestPrediction.className);
    } else {
        // Si no hay gesto claro, detener movimiento
        window.controlGame("NEUTRO");
    }
}

function processGesture(gesture) {
    const label = gesture.toLowerCase();
    const display = document.getElementById('current-gesture');
    
    // Mapeo de gestos a acciones del juego
    // El modelo tiene clases: "Arriba", "Abajo", "Izquierda", "Derecha", "Neutral" (o similar)
    if (label.includes("arriba")) {
        display.innerText = "ACCION: AVANZAR";
        window.controlGame("arriba");
    } else if (label.includes("abajo")) {
        display.innerText = "ACCION: RETROCEDER";
        window.controlGame("abajo");
    } else if (label.includes("izquierda")) {
        display.innerText = "ACCION: GIRAR IZQUIERDA";
        window.controlGame("izquierda");
    } else if (label.includes("derecha")) {
        display.innerText = "ACCION: GIRAR DERECHA";
        window.controlGame("derecha");
    } else {
        display.innerText = "DETECTANDO...";
        window.controlGame("neutral");
    }
}

// Eliminated auto-start to avoid permission errors on load.
// Called from script.js when startGame() is executed.
