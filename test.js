// 📋 Script de prueba para events.js
const { main } = require("./events.js");

// Mock callback para capturar resultados
let testResult = null;
const testCallback = (result) => {
  testResult = result;
  console.log("\n✅ RESULTADO DEL TEST:\n");
  console.log(JSON.stringify(result, null, 2));
};

// Ejecutar la función principal
console.log("🚀 Iniciando test de eventos...\n");
main({}, testCallback).catch((err) => {
  console.error("❌ Error al ejecutar el test:", err);
});
