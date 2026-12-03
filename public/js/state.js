// =========================================================================
// DATOS POR DEFECTO (PRODUCTOS + STOCK SEPARADO POR TAMAÑO)
// =========================================================================
function createDefaultState() {
  return {
    version: 2,
    settings: {
      reservePct: 0
    },
    stock: [
      { id: "stk_alu600", name: "Vaso Aluminio 600 ml", qty: 0, min: 5, unitCost: 1950 },
      { id: "stk_alu1000", name: "Vaso Aluminio 1 lt", qty: 0, min: 5, unitCost: 2200 },
      { id: "stk_ciano", name: "Pegamento Cianocrilato", qty: 0, min: 2, unitCost: 4500 },
      { id: "stk_anillas", name: "Anillas para llaveros", qty: 0, min: 20, unitCost: 100 }
    ],
    products: [
      { id: "prd_1", name: "Aluminio 600 ml", price: 2800, cost: 1950, stockId: "stk_alu600", stockPerUnit: 1 },
      { id: "prd_2", name: "Aluminio 1 lt", price: 3300, cost: 2200, stockId: "stk_alu1000", stockPerUnit: 1 },
      { id: "prd_3", name: "Cianocrilato", price: 8000, cost: 4500, stockId: "stk_ciano", stockPerUnit: 1 },
      { id: "prd_4", name: "Cianocrilato x2", price: 15000, cost: 9000, stockId: "stk_ciano", stockPerUnit: 2 },
      { id: "prd_5", name: "Chop 1 litro", price: 26000, cost: 9500, stockId: "stk_alu1000", stockPerUnit: 1 },
      { id: "prd_6", name: "Chop 600 ml", price: 20000, cost: 6500, stockId: "stk_alu600", stockPerUnit: 1 }
    ],
    clients: [],
    sales: [],
    expenses: [],
    orders: []
  };
}

// =========================================================================
// ESTADO GLOBAL DE LA APP
// =========================================================================
let state = createDefaultState();
let activeTab = "resumen";
let selectedPeriod = new Date().toISOString().slice(0, 7); // YYYY-MM actual
let orderFilter = "todos";
let trackingFilter = "todos";
let trackingSearch = "";
let confirmDeleteId = null;
let editingClientId = null;
let editingProductId = null;
let editingOrderId = null;

let authToken = localStorage.getItem("nea3d_token") || sessionStorage.getItem("nea3d_token") || "";
let isCloudMode = true;
let STORAGE_KEY_LOCAL = "nea3dprint_state_backup_v2";

