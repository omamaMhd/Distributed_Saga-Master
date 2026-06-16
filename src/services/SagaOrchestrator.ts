import express from 'express';

// ============================================================================
// 🧠 Distributed Saga Multi-Service Coordinator Engine (Master Level)
// ============================================================================

interface SagaStep {
  service: string;
  actionName: string;
  compensateName: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'COMPENSATED';
  execute: () => Promise<void>;
  compensate: () => Promise<void>;
}

export class SagaTransactionOrchestrator {
  public steps: SagaStep[] = [];
  public consoleLogs: string[] = [];
  public currentOutcomeMessage: string = 'Saga coordinator state initialized. Ready to process multi-service orders.';

  constructor() {
    this.consoleLogs.push('» Saga coordinator state initialized. Ready to process multi-service orders.');
  }

  public log(message: string) {
    const timestamp = new Date().toLocaleTimeString();
    this.consoleLogs.unshift('[' + timestamp + '] ' + message);
  }

  public registerStep(
    service: string,
    actionName: string,
    compensateName: string,
    exec: () => Promise<void>,
    comp: () => Promise<void>
  ) {
    this.steps.push({ service, actionName, compensateName, status: 'PENDING', execute: exec, compensate: comp });
  }

  public resetSteps() {
    this.steps.forEach(step => step.status = 'PENDING');
  }

  async runTransaction(failAtService: string | null = null): Promise<boolean> {
    this.resetSteps();
    this.log('🚀 [SAGA START] Starting execution sequence for Vacation Booking workflow...');
    this.currentOutcomeMessage = '🔄 Executing distributed transaction pipeline sequentially...';

    const executedIndices: number[] = [];

    for (let i = 0; i < this.steps.length; i++) {
      const step = this.steps[i];
      this.log('⚡ [STEP ' + (i + 1) + '] Invoking ' + step.service + ' -> ' + step.actionName);

      if (failAtService === step.service) {
        step.status = 'FAILED';
        this.log('❌ [FAILURE INJECTED] ' + step.service + ' encountered a non-recoverable error code!');
        await this.executeCompensations(executedIndices);
        this.currentOutcomeMessage = '💥 Saga aborted due to ' + step.service + ' failure. Reverse compensation executed successfully!';
        return false;
      }

      try {
        await step.execute();
        step.status = 'SUCCESS';
        executedIndices.push(i);
        this.log('✅ [SUCCESS] ' + step.service + ' phase completed locally.');
      } catch (err) {
        step.status = 'FAILED';
        this.log('❌ [CRITICAL ERROR] ' + step.service + ' failed unexpectedly!');
        await this.executeCompensations(executedIndices);
        this.currentOutcomeMessage = '💥 Unexpected exception at ' + step.service + '. Automated backward recovery triggered.';
        return false;
      }
    }

    this.log('🎉 [SAGA SUCCESS] All distributed microservice steps committed natively! Global Consistency maintained.');
    this.currentOutcomeMessage = '👑 Saga workflow completed successfully! Flight, Hotel, and Taxi fully secured.';
    return true;
  }

  private async executeCompensations(executedIndices: number[]) {
    this.log('⚠️ [BACKWARD RECOVERY] Initiating compensating rollbacks in reverse chronological order...');
    for (let j = executedIndices.length - 1; j >= 0; j--) {
      const stepIdx = executedIndices[j];
      const step = this.steps[stepIdx];
      step.status = 'COMPENSATED';
      this.log('🔄 [ROLLBACK] Invoking compensation on: ' + step.service + ' -> ' + step.compensateName);
      await step.compensate();
    }
    this.log('🛑 [ROLLBACK COMPLETE] Global cluster state synchronized back to base checkpoint.');
  }
}

// ============================================================================
// 🏗️ Simulated Microservices
// ============================================================================

const coordinator = new SagaTransactionOrchestrator();

coordinator.registerStep(
  'Billing API',
  'Action: Hold Amount $250.00',
  'Compensate: RefundCharge ($250.00)',
  async () => { console.log('¼ [LOCAL TX] Billing API: Captured and held $250.00 successfully.'); },
  async () => { console.log('🔄 [COMPENSATION] Billing API: Executed RefundCharge ($250.00) client balance restored.'); }
);

coordinator.registerStep(
  'Inventory Service',
  'Action: Lock Physical SKU Items',
  'Compensate: UnlockSKU',
  async () => { console.log('🏨 [LOCAL TX] Inventory Service: Secured hotel room and locked items in stock.'); },
  async () => { console.log('🔄 [COMPENSATION] Inventory Service: Released stock lock via UnlockSKU workflow.'); }
);

coordinator.registerStep(
  'Logistics Endpoint',
  'Action: Generate Shipping Manifest',
  'Compensate: ReclaimCourierBooking',
  async () => { console.log('🚖 [LOCAL TX] Logistics Endpoint: Taxi booking confirmed and shipping manifest generated.'); },
  async () => { console.log('🔄 [COMPENSATION] Logistics Endpoint: Cancelled taxi booking via ReclaimCourierBooking API.'); }
);

// ============================================================================
// 🌐 Express Server
// ============================================================================

const app = express();
app.use(express.json());

app.get('/', (req, res) => {
  const stepsHtml = coordinator.steps.map((s, idx) => {
    let borderColors = 'border-slate-800 bg-slate-900/50';
    let badgeColor = 'text-slate-400 bg-slate-800';
    
    if (s.status === 'SUCCESS') { borderColors = 'border-emerald-600 bg-emerald-950/20'; badgeColor = 'text-emerald-400 bg-emerald-950'; }
    if (s.status === 'FAILED') { borderColors = 'border-rose-600 bg-rose-950/20'; badgeColor = 'text-rose-400 bg-rose-950'; }
    if (s.status === 'COMPENSATED') { borderColors = 'border-amber-600 bg-amber-950/20'; badgeColor = 'text-amber-400 bg-amber-950'; }

    return `
      <div class="border ${borderColors} p-5 rounded-xl shadow-inner transition-all duration-300">
        <div class="flex justify-between items-center mb-3">
          <span class="text-xs font-mono font-bold tracking-wider text-slate-500">STEP ${idx + 1}</span>
          <span class="px-2 py-0.5 text-[10px] font-mono font-bold rounded uppercase ${badgeColor}">${s.status}</span>
        </div>
        <h4 class="text-white font-bold text-base mb-1">${s.service}</h4>
        <p class="text-xs text-slate-400 font-mono mb-2">${s.actionName}</p>
        <p class="text-[11px] text-amber-500/80 font-mono italic">Compensate: ${s.compensateName}</p>
      </div>
    `;
  }).join('');

  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Distributed Saga Multi-Service Coordinator</title>
        <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
    </head>
    <body class="bg-slate-950 text-slate-100 font-sans min-h-screen py-8 px-4">
        <div class="max-w-4xl mx-auto">
            <header class="border-b border-slate-800 pb-4 mb-6">
                <div class="flex justify-between items-center">
                    <div>
                        <span class="text-xs font-mono font-bold text-cyan-400 tracking-widest uppercase">Master Level Distributed Pipeline</span>
                        <h1 class="text-2xl font-extrabold text-white mt-1">Distributed Saga Multi-Service Coordinator</h1>
                    </div>
                    <span class="px-3 py-1 bg-cyan-950 border border-cyan-800 text-cyan-400 text-xs font-mono font-bold rounded-full">System: Vacation Order Coordinator</span>
                </div>
            </header>

            <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
                <h3 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Node Connections & Cluster Topology</h3>
                <div class="flex justify-center items-center gap-12 py-6 bg-slate-950/60 rounded-xl border border-slate-900">
                    <div class="bg-amber-900/40 border border-amber-700 px-4 py-2.5 rounded-lg text-xs font-mono font-bold text-amber-300 shadow-md">Saga Tx Orchestrator</div>
                    <div class="text-slate-600 text-xl font-mono">───</div>
                    <div class="flex flex-col gap-3">
                        <div class="bg-slate-800 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono text-slate-300">Payment Charge (Billing)</div>
                        <div class="bg-slate-800 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono text-slate-300">Inventory Book (Stock)</div>
                        <div class="bg-slate-800 border border-slate-700 px-3 py-1.5 rounded text-xs font-mono text-slate-300">DHL Dispatch (Logistics)</div>
                    </div>
                </div>
            </div>

            <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 mb-6">
                <h3 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Inject Transaction Block Disruption:</h3>
                <p class="text-xs text-slate-400 mb-4">Test automated reverse compensation APIs upon microservice transaction exceptions.</p>
                
                <div class="flex gap-4">
                    <button onclick="runSaga('none')" class="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 px-4 rounded-lg text-xs transition cursor-pointer">🟢 Success Flow</button>
                    <button onclick="runSaga('Billing API')" class="flex-1 bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-800 text-rose-400 font-bold py-2 px-4 rounded-lg text-xs transition cursor-pointer">💥 Fail Billing</button>
                    <button onclick="runSaga('Inventory Service')" class="flex-1 bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-800 text-rose-400 font-bold py-2 px-4 rounded-lg text-xs transition cursor-pointer">💥 Fail Inventory</button>
                    <button onclick="runSaga('Logistics Endpoint')" class="flex-1 bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-800 text-rose-400 font-bold py-2 px-4 rounded-lg text-xs transition cursor-pointer">💥 Fail Logistics</button>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                ${stepsHtml}
            </div>

            <div class="mb-6">
                <button onclick="runSaga('none')" class="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold py-3.5 px-6 rounded-xl text-sm transition tracking-wide cursor-pointer shadow-lg shadow-cyan-950/50 uppercase">
                    Place Atomic Checkout Order
                </button>
            </div>

            <div class="bg-slate-900 border border-slate-800 p-4 rounded-xl text-center mb-6">
                <span class="text-[10px] uppercase font-bold tracking-widest text-slate-500 block mb-1">Saga Distributed Workflow Outcome</span>
                <p class="text-sm font-medium text-slate-200 font-mono">${coordinator.currentOutcomeMessage}</p>
            </div>

            <div class="bg-slate-900 border border-slate-800 rounded-xl p-5">
                <h3 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Saga Coordinator Console Monitor</h3>
                <div class="bg-slate-950 p-4 rounded-lg font-mono text-xs max-h-48 overflow-y-auto border border-slate-900 text-cyan-400/90 leading-relaxed">
                    ${coordinator.consoleLogs.map(l => `<div class="border-b border-slate-900/40 py-1">${l}</div>`).join('')}
                </div>
            </div>
        </div>

        <script>
            function runSaga(failMode) {
                fetch('/run-saga', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ failAt: failMode })
                }).then(() => {
                    location.reload();
                });
            }
        </script>
    </body>
    </html>
  `);
});

app.post('/run-saga', async (req, res) => {
  const { failAt } = req.body;
  const targetFail = failAt === 'none' ? null : failAt;
  await coordinator.runTransaction(targetFail);
  res.json({ status: 'processed' });
});

app.listen(8080, () => {
  console.log('\n🚀 [MASTER SAGA READY] Orchestrator running live at http://127.0.0.1:8080');
});