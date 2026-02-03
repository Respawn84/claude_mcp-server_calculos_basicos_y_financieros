#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// Tipos de operaciones soportadas
type OperationType =
  | "add" | "subtract" | "multiply" | "divide" | "power" | "sqrt"
  | "percentage" | "percentage_change" | "investment_return"
  | "average_cost" | "portfolio_value"
  | "loan_payment" | "loan_total_cost" | "early_payment_savings";

// Interfaz para los parámetros de cálculo
interface CalculateParams {
  operation: OperationType;
  values: number[];
  details?: {
    // Inversiones
    initial_value?: number;
    final_value?: number;
    shares?: number;
    price_per_share?: number;
    commission_buy?: number;
    commission_sell?: number;
    holdings?: Array<{ shares: number; price: number }>;
    
    // Préstamos
    principal?: number;
    annual_rate?: number;
    years?: number;
    months?: number;
    early_payment?: number;
    early_payment_month?: number;
  };
}

// Crear instancia del servidor
const server = new Server(
  {
    name: "calculator-investment-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Funciones de cálculo
function performCalculation(params: CalculateParams): string {
  const { operation, values, details } = params;

  try {
    switch (operation) {
      // Operaciones básicas
      case "add":
        return values.reduce((a, b) => a + b, 0).toString();

      case "subtract":
        if (values.length < 2) throw new Error("Se necesitan al menos 2 valores");
        return values.reduce((a, b) => a - b).toString();

      case "multiply":
        return values.reduce((a, b) => a * b, 1).toString();

      case "divide":
        if (values.length < 2) throw new Error("Se necesitan al menos 2 valores");
        if (values.slice(1).some(v => v === 0)) throw new Error("División por cero");
        return values.reduce((a, b) => a / b).toString();

      case "power":
        if (values.length !== 2) throw new Error("Se necesitan exactamente 2 valores (base, exponente)");
        return Math.pow(values[0], values[1]).toString();

      case "sqrt":
        if (values.length !== 1) throw new Error("Se necesita exactamente 1 valor");
        if (values[0] < 0) throw new Error("No se puede calcular raíz cuadrada de número negativo");
        return Math.sqrt(values[0]).toString();

      case "percentage":
        if (values.length !== 2) throw new Error("Se necesitan 2 valores (cantidad, porcentaje)");
        return ((values[0] * values[1]) / 100).toString();

      // Operaciones financieras
      case "percentage_change":
        if (!details?.initial_value || !details?.final_value) {
          throw new Error("Se necesitan initial_value y final_value");
        }
        const change = ((details.final_value - details.initial_value) / details.initial_value) * 100;
        return change.toFixed(2);

      case "investment_return": {
        if (!details?.shares || !details?.price_per_share) {
          throw new Error("Se necesitan shares y price_per_share");
        }
        const initial_cost = details.initial_value || 0;
        const current_value = details.shares * details.price_per_share;
        const commission_sell = details.commission_sell || 0;
        const net_value = current_value - commission_sell;
        const profit = net_value - initial_cost;
        const profit_percent = initial_cost > 0 ? (profit / initial_cost) * 100 : 0;

        return JSON.stringify({
          initial_cost: initial_cost.toFixed(2),
          current_value: current_value.toFixed(2),
          commission_sell: commission_sell.toFixed(2),
          net_value: net_value.toFixed(2),
          profit: profit.toFixed(2),
          profit_percent: profit_percent.toFixed(2)
        }, null, 2);
      }

      case "average_cost":
        if (!details?.holdings || details.holdings.length === 0) {
          throw new Error("Se necesita array de holdings con {shares, price}");
        }
        const total_shares = details.holdings.reduce((sum, h) => sum + h.shares, 0);
        const total_cost = details.holdings.reduce((sum, h) => sum + (h.shares * h.price), 0);
        const avg_cost = total_cost / total_shares;
        
        return JSON.stringify({
          total_shares: total_shares,
          total_cost: total_cost.toFixed(2),
          average_cost: avg_cost.toFixed(2)
        }, null, 2);

      case "portfolio_value":
        if (!details?.holdings || details.holdings.length === 0) {
          throw new Error("Se necesita array de holdings con {shares, price}");
        }
        const portfolio_value = details.holdings.reduce(
          (sum, h) => sum + (h.shares * h.price), 0
        );
        
        return JSON.stringify({
          total_value: portfolio_value.toFixed(2),
          positions: details.holdings.map(h => ({
            shares: h.shares,
            price: h.price,
            value: (h.shares * h.price).toFixed(2)
          }))
        }, null, 2);

      // Operaciones de préstamos
      case "loan_payment": {
        if (!details?.principal || !details?.annual_rate) {
          throw new Error("Se necesitan principal y annual_rate");
        }
        const months = details.months || (details.years ? details.years * 12 : 0);
        if (months === 0) {
          throw new Error("Se necesita months o years");
        }
        
        const monthly_rate = details.annual_rate / 100 / 12;
        const monthly_payment = details.principal * 
          (monthly_rate * Math.pow(1 + monthly_rate, months)) / 
          (Math.pow(1 + monthly_rate, months) - 1);
        
        const total_paid = monthly_payment * months;
        const total_interest = total_paid - details.principal;
        
        return JSON.stringify({
          principal: details.principal.toFixed(2),
          annual_rate: details.annual_rate.toFixed(2),
          months: months,
          monthly_payment: monthly_payment.toFixed(2),
          total_paid: total_paid.toFixed(2),
          total_interest: total_interest.toFixed(2)
        }, null, 2);
      }

      case "loan_total_cost": {
        if (!details?.principal || !details?.annual_rate) {
          throw new Error("Se necesitan principal y annual_rate");
        }
        const months = details.months || (details.years ? details.years * 12 : 0);
        if (months === 0) {
          throw new Error("Se necesita months o years");
        }
        
        const monthly_rate = details.annual_rate / 100 / 12;
        const monthly_payment = details.principal * 
          (monthly_rate * Math.pow(1 + monthly_rate, months)) / 
          (Math.pow(1 + monthly_rate, months) - 1);
        
        const total_paid = monthly_payment * months;
        const total_interest = total_paid - details.principal;
        
        return JSON.stringify({
          principal: details.principal.toFixed(2),
          total_interest: total_interest.toFixed(2),
          total_paid: total_paid.toFixed(2),
          monthly_payment: monthly_payment.toFixed(2)
        }, null, 2);
      }

      case "early_payment_savings": {
        if (!details?.principal || !details?.annual_rate || !details?.early_payment) {
          throw new Error("Se necesitan principal, annual_rate y early_payment");
        }
        const months = details.months || (details.years ? details.years * 12 : 0);
        if (months === 0) {
          throw new Error("Se necesita months o years");
        }
        const early_month = details.early_payment_month || 12;
        
        const monthly_rate = details.annual_rate / 100 / 12;
        
        // Cálculo del préstamo original
        const original_payment = details.principal * 
          (monthly_rate * Math.pow(1 + monthly_rate, months)) / 
          (Math.pow(1 + monthly_rate, months) - 1);
        const original_total = original_payment * months;
        const original_interest = original_total - details.principal;
        
        // Calcular capital pendiente en el mes de amortización
        let remaining_principal = details.principal;
        for (let i = 0; i < early_month; i++) {
          const interest_payment = remaining_principal * monthly_rate;
          const principal_payment = original_payment - interest_payment;
          remaining_principal -= principal_payment;
        }
        
        // Nuevo principal después de amortización anticipada
        const new_principal = remaining_principal - details.early_payment;
        const remaining_months = months - early_month;
        
        // Nuevo pago mensual
        const new_payment = new_principal * 
          (monthly_rate * Math.pow(1 + monthly_rate, remaining_months)) / 
          (Math.pow(1 + monthly_rate, remaining_months) - 1);
        
        // Intereses pagados hasta la amortización
        let interest_paid_before = 0;
        let temp_principal = details.principal;
        for (let i = 0; i < early_month; i++) {
          const interest_payment = temp_principal * monthly_rate;
          interest_paid_before += interest_payment;
          const principal_payment = original_payment - interest_payment;
          temp_principal -= principal_payment;
        }
        
        // Total con amortización anticipada
        const new_total_interest = interest_paid_before + (new_payment * remaining_months - new_principal);
        const savings = original_interest - new_total_interest;
        
        return JSON.stringify({
          original_monthly_payment: original_payment.toFixed(2),
          original_total_interest: original_interest.toFixed(2),
          early_payment_amount: details.early_payment.toFixed(2),
          early_payment_month: early_month,
          new_monthly_payment: new_payment.toFixed(2),
          new_total_interest: new_total_interest.toFixed(2),
          interest_savings: savings.toFixed(2),
          percentage_saved: ((savings / original_interest) * 100).toFixed(2)
        }, null, 2);
      }

      default:
        throw new Error(`Operación no reconocida: ${operation}`);
    }
  } catch (error) {
    throw new Error(`Error en cálculo: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Handler para listar las herramientas disponibles
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "calculate",
        description: `Realiza cálculos matemáticos y financieros. Operaciones disponibles:

MATEMÁTICAS BÁSICAS:
- add: Suma múltiples valores
- subtract: Resta valores en orden
- multiply: Multiplica múltiples valores
- divide: Divide valores en orden
- power: Potencia (base, exponente)
- sqrt: Raíz cuadrada
- percentage: Calcula porcentaje de un valor

FINANCIERAS (INVERSIONES):
- percentage_change: Cambio porcentual entre dos valores
- investment_return: Calcula ganancia/pérdida de inversión
- average_cost: Coste medio de acciones
- portfolio_value: Valor total de cartera

FINANCIERAS (PRÉSTAMOS):
- loan_payment: Calcula cuota mensual de un préstamo
- loan_total_cost: Calcula coste total e intereses de un préstamo
- early_payment_savings: Calcula ahorro por amortización anticipada`,
        inputSchema: {
          type: "object",
          properties: {
            operation: {
              type: "string",
              enum: [
                "add", "subtract", "multiply", "divide", "power", "sqrt",
                "percentage", "percentage_change", "investment_return",
                "average_cost", "portfolio_value",
                "loan_payment", "loan_total_cost", "early_payment_savings"
              ],
              description: "Tipo de operación a realizar",
            },
            values: {
              type: "array",
              items: { type: "number" },
              description: "Valores numéricos para operaciones básicas",
            },
            details: {
              type: "object",
              description: "Detalles adicionales para operaciones financieras",
              properties: {
                initial_value: {
                  type: "number",
                  description: "Valor inicial (para percentage_change, investment_return)",
                },
                final_value: {
                  type: "number",
                  description: "Valor final (para percentage_change)",
                },
                shares: {
                  type: "number",
                  description: "Número de acciones",
                },
                price_per_share: {
                  type: "number",
                  description: "Precio por acción",
                },
                commission_buy: {
                  type: "number",
                  description: "Comisión de compra en euros/dólares (cantidad fija)",
                },
                commission_sell: {
                  type: "number",
                  description: "Comisión de venta en euros/dólares (cantidad fija)",
                },
                holdings: {
                  type: "array",
                  description: "Array de posiciones {shares, price}",
                  items: {
                    type: "object",
                    properties: {
                      shares: { type: "number" },
                      price: { type: "number" },
                    },
                  },
                },
                principal: {
                  type: "number",
                  description: "Capital del préstamo",
                },
                annual_rate: {
                  type: "number",
                  description: "Tasa anual de interés (TAE) en porcentaje",
                },
                years: {
                  type: "number",
                  description: "Plazo del préstamo en años",
                },
                months: {
                  type: "number",
                  description: "Plazo del préstamo en meses (alternativa a years)",
                },
                early_payment: {
                  type: "number",
                  description: "Cantidad de amortización anticipada",
                },
                early_payment_month: {
                  type: "number",
                  description: "Mes en el que se hace la amortización anticipada (por defecto 12)",
                },
              },
            },
          },
          required: ["operation"],
        },
      },
    ],
  };
});

// Handler para ejecutar las herramientas
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === "calculate") {
    const params = request.params.arguments as unknown as CalculateParams;

    try {
      const result = performCalculation(params);

      return {
        content: [
          {
            type: "text",
            text: result,
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  }

  throw new Error(`Herramienta desconocida: ${request.params.name}`);
});

// Iniciar el servidor
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Servidor MCP Calculator-Investment iniciado correctamente");
}

main().catch((error) => {
  console.error("Error fatal:", error);
  process.exit(1);
});