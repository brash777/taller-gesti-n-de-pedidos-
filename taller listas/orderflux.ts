// ============================================================
// OrderFlux System - Gestión de Pedidos con Listas en TypeScript
// Estructuras de Datos - Taller de Listas
// ============================================================

// ─────────────────────────────────────────────
// INTERFACES
// ─────────────────────────────────────────────

interface Tradeable {
  tradeableId: string;
  tradeableLabel: string;
  tradeableValue: number;
}

interface Requisition extends Tradeable {
  requestedBy: string;
  requisitionDate: string;
  urgencyRank: "low" | "medium" | "high";
}

interface QuotationDocket extends Tradeable {
  linkedRequisitionId: string;
  quotedByVendor: string;
  quotationExpiry: string;
  requiresSupervisorStamp: boolean;
}

interface ApprovalStamp {
  stampId: string;
  stampedByAgent: string;
  stampedAt: string;
  verdict: "approved" | "rejected";
  stampNote: string;
}

interface MerchandiseOrder extends Tradeable {
  originQuotationId: string;
  destinationWarehouse: string;
  orderBatchCode: string;
  currentStageTag:
    | "pending_review"
    | "seller_processing"
    | "invoice_ready"
    | "dispatched"
    | "finalized";
}

interface InvoiceLedger {
  ledgerId: string;
  boundOrderId: string;
  invoiceAmount: number;
  paymentCollectedBy: string;
  ledgerClosedAt: string;
}

interface DeliveryManifest {
  manifestId: string;
  manifestOrderId: string;
  receivingAgentCode: string;
  receivedAt: string;
  conditionReport: "intact" | "damaged" | "partial";
}

// ─────────────────────────────────────────────
// CLASE BASE: NexusQueue (Lista genérica con operaciones)
// ─────────────────────────────────────────────

class NexusQueue<T> {
  private vaultItems: T[] = [];
  private readonly vaultLabel: string;

  constructor(vaultLabel: string) {
    this.vaultLabel = vaultLabel;
  }

  // Agregar al final
  enqueueItem(item: T): void {
    this.vaultItems.push(item);
  }

  // Quitar del frente
  dequeueItem(): T | undefined {
    return this.vaultItems.shift();
  }

  // Insertar en posición específica
  spliceInsert(index: number, item: T): void {
    this.vaultItems.splice(index, 0, item);
  }

  // Eliminar por índice
  spliceRemove(index: number): T | undefined {
    const removed = this.vaultItems.splice(index, 1);
    return removed.length > 0 ? removed[0] : undefined;
  }

  // Buscar por predicado
  huntItem(predicate: (item: T) => boolean): T | undefined {
    return this.vaultItems.find(predicate);
  }

  // Filtrar lista
  filterVault(predicate: (item: T) => boolean): T[] {
    return this.vaultItems.filter(predicate);
  }

  // Mapear lista
  mapVault<U>(transform: (item: T) => U): U[] {
    return this.vaultItems.map(transform);
  }

  // Ordenar lista
  sortVault(compareFn: (a: T, b: T) => number): void {
    this.vaultItems.sort(compareFn);
  }

  // Reducir lista
  reduceVault<U>(reducer: (acc: U, item: T) => U, initial: U): U {
    return this.vaultItems.reduce(reducer, initial);
  }

  // Ver todos los ítems
  peekAll(): T[] {
    return [...this.vaultItems];
  }

  // Tamaño
  vaultSize(): number {
    return this.vaultItems.length;
  }

  // Vaciar
  purgeVault(): void {
    this.vaultItems = [];
  }

  // Verificar si existe
  containsItem(predicate: (item: T) => boolean): boolean {
    return this.vaultItems.some(predicate);
  }

  // Obtener por índice
  fetchByIndex(index: number): T | undefined {
    return this.vaultItems[index];
  }

  getLabel(): string {
    return this.vaultLabel;
  }
}

// ─────────────────────────────────────────────
// ACTORES / DEPARTAMENTOS
// ─────────────────────────────────────────────

class ShippingNexus {
  private pendingRequisitions: NexusQueue<Requisition>;
  private dispatchedManifests: NexusQueue<DeliveryManifest>;

  constructor() {
    this.pendingRequisitions = new NexusQueue<Requisition>(
      "Shipping - Requisitions"
    );
    this.dispatchedManifests = new NexusQueue<DeliveryManifest>(
      "Shipping - Manifests"
    );
  }

  craftRequisition(
    label: string,
    value: number,
    urgency: "low" | "medium" | "high"
  ): Requisition {
    const req: Requisition = {
      tradeableId: `REQ-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      tradeableLabel: label,
      tradeableValue: value,
      requestedBy: "ShippingNexus",
      requisitionDate: new Date().toLocaleDateString("es-CO"),
      urgencyRank: urgency,
    };
    this.pendingRequisitions.enqueueItem(req);
    return req;
  }

  getPendingRequisitions(): NexusQueue<Requisition> {
    return this.pendingRequisitions;
  }

  registerManifest(manifest: DeliveryManifest): void {
    this.dispatchedManifests.enqueueItem(manifest);
  }

  getManifests(): NexusQueue<DeliveryManifest> {
    return this.dispatchedManifests;
  }

  sortRequisitionsByUrgency(): void {
    const urgencyWeight = { high: 0, medium: 1, low: 2 };
    this.pendingRequisitions.sortVault(
      (a, b) => urgencyWeight[a.urgencyRank] - urgencyWeight[b.urgencyRank]
    );
  }

  getTotalRequisitionValue(): number {
    return this.pendingRequisitions.reduceVault(
      (sum, r) => sum + r.tradeableValue,
      0
    );
  }
}

class BrokerVault {
  private rfqQueue: NexusQueue<QuotationDocket>;
  private processedDockets: NexusQueue<QuotationDocket>;

  constructor() {
    this.rfqQueue = new NexusQueue<QuotationDocket>("Broker - RFQ Queue");
    this.processedDockets = new NexusQueue<QuotationDocket>(
      "Broker - Processed"
    );
  }

  buildQuotationDocket(
    req: Requisition,
    vendor: string,
    needsReview: boolean
  ): QuotationDocket {
    const docket: QuotationDocket = {
      tradeableId: `QD-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      tradeableLabel: `Cotización para: ${req.tradeableLabel}`,
      tradeableValue: req.tradeableValue * 1.15,
      linkedRequisitionId: req.tradeableId,
      quotedByVendor: vendor,
      quotationExpiry: new Date(
        Date.now() + 7 * 86400000
      ).toLocaleDateString("es-CO"),
      requiresSupervisorStamp: needsReview,
    };
    this.rfqQueue.enqueueItem(docket);
    return docket;
  }

  markAsProcessed(docketId: string): void {
    const idx = this.rfqQueue
      .peekAll()
      .findIndex((d) => d.tradeableId === docketId);
    if (idx !== -1) {
      const removed = this.rfqQueue.spliceRemove(idx);
      if (removed) this.processedDockets.enqueueItem(removed);
    }
  }

  getDocketsNeedingReview(): QuotationDocket[] {
    return this.rfqQueue.filterVault((d) => d.requiresSupervisorStamp);
  }

  getRFQQueue(): NexusQueue<QuotationDocket> {
    return this.rfqQueue;
  }
  getProcessedDockets(): NexusQueue<QuotationDocket> {
    return this.processedDockets;
  }
}

class OverseerChamber {
  private pendingStamps: NexusQueue<ApprovalStamp>;
  private evaluationLog: NexusQueue<QuotationDocket>;
  private rejectionLog: NexusQueue<QuotationDocket>;

  constructor() {
    this.pendingStamps = new NexusQueue<ApprovalStamp>(
      "Overseer - Pending Stamps"
    );
    this.evaluationLog = new NexusQueue<QuotationDocket>(
      "Overseer - Approved"
    );
    this.rejectionLog = new NexusQueue<QuotationDocket>(
      "Overseer - Rejected"
    );
  }

  evaluateDocket(
    docket: QuotationDocket,
    verdict: "approved" | "rejected",
    note: string
  ): ApprovalStamp {
    const stamp: ApprovalStamp = {
      stampId: `STAMP-${Date.now()}`,
      stampedByAgent: "OverseerChamber",
      stampedAt: new Date().toLocaleDateString("es-CO"),
      verdict,
      stampNote: note,
    };
    this.pendingStamps.enqueueItem(stamp);

    if (verdict === "approved") {
      this.evaluationLog.enqueueItem(docket);
    } else {
      this.rejectionLog.enqueueItem(docket);
    }
    return stamp;
  }

  getApprovalRate(): number {
    const approved = this.evaluationLog.vaultSize();
    const total = approved + this.rejectionLog.vaultSize();
    return total === 0 ? 0 : Math.round((approved / total) * 100);
  }

  getPendingStamps(): NexusQueue<ApprovalStamp> {
    return this.pendingStamps;
  }
  getApproved(): NexusQueue<QuotationDocket> {
    return this.evaluationLog;
  }
  getRejected(): NexusQueue<QuotationDocket> {
    return this.rejectionLog;
  }
}

class MerchantGuild {
  private incomingQuotations: NexusQueue<QuotationDocket>;
  private activeOrders: NexusQueue<MerchandiseOrder>;
  private invoiceRegistry: NexusQueue<InvoiceLedger>;

  constructor() {
    this.incomingQuotations = new NexusQueue<QuotationDocket>(
      "Merchant - Incoming Quotations"
    );
    this.activeOrders = new NexusQueue<MerchandiseOrder>(
      "Merchant - Active Orders"
    );
    this.invoiceRegistry = new NexusQueue<InvoiceLedger>(
      "Merchant - Invoice Registry"
    );
  }

  receiveQuotation(docket: QuotationDocket): void {
    this.incomingQuotations.enqueueItem(docket);
  }

  forgeOrder(docket: QuotationDocket, warehouse: string): MerchandiseOrder {
    const order: MerchandiseOrder = {
      tradeableId: `ORD-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      tradeableLabel: `Orden: ${docket.tradeableLabel}`,
      tradeableValue: docket.tradeableValue,
      originQuotationId: docket.tradeableId,
      destinationWarehouse: warehouse,
      orderBatchCode: `BATCH-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
      currentStageTag: "pending_review",
    };
    this.activeOrders.enqueueItem(order);
    return order;
  }

  advanceOrderStage(orderId: string): void {
    const stageFlow: MerchandiseOrder["currentStageTag"][] = [
      "pending_review",
      "seller_processing",
      "invoice_ready",
      "dispatched",
      "finalized",
    ];
    const order = this.activeOrders.huntItem(
      (o) => o.tradeableId === orderId
    );
    if (order) {
      const currentIdx = stageFlow.indexOf(order.currentStageTag);
      if (currentIdx < stageFlow.length - 1) {
        order.currentStageTag = stageFlow[currentIdx + 1] as MerchandiseOrder["currentStageTag"];
      }
    }
  }

  registerInvoice(order: MerchandiseOrder, collector: string): InvoiceLedger {
    const ledger: InvoiceLedger = {
      ledgerId: `INV-${Date.now()}`,
      boundOrderId: order.tradeableId,
      invoiceAmount: order.tradeableValue,
      paymentCollectedBy: collector,
      ledgerClosedAt: new Date().toLocaleDateString("es-CO"),
    };
    this.invoiceRegistry.enqueueItem(ledger);
    return ledger;
  }

  getOrdersByStage(stage: MerchandiseOrder["currentStageTag"]): MerchandiseOrder[] {
    return this.activeOrders.filterVault((o) => o.currentStageTag === stage);
  }

  getTotalRevenue(): number {
    return this.invoiceRegistry.reduceVault(
      (sum, inv) => sum + inv.invoiceAmount,
      0
    );
  }

  getIncomingQuotations(): NexusQueue<QuotationDocket> {
    return this.incomingQuotations;
  }
  getActiveOrders(): NexusQueue<MerchandiseOrder> {
    return this.activeOrders;
  }
  getInvoiceRegistry(): NexusQueue<InvoiceLedger> {
    return this.invoiceRegistry;
  }
}

class ReceiverPost {
  private awaitingDeliveries: NexusQueue<MerchandiseOrder>;
  private completedManifests: NexusQueue<DeliveryManifest>;

  constructor() {
    this.awaitingDeliveries = new NexusQueue<MerchandiseOrder>(
      "Receiver - Awaiting"
    );
    this.completedManifests = new NexusQueue<DeliveryManifest>(
      "Receiver - Completed Manifests"
    );
  }

  registerAwaitingOrder(order: MerchandiseOrder): void {
    this.awaitingDeliveries.enqueueItem(order);
  }

  confirmReceipt(
    order: MerchandiseOrder,
    agentCode: string,
    condition: "intact" | "damaged" | "partial"
  ): DeliveryManifest {
    const manifest: DeliveryManifest = {
      manifestId: `MAN-${Date.now()}`,
      manifestOrderId: order.tradeableId,
      receivingAgentCode: agentCode,
      receivedAt: new Date().toLocaleDateString("es-CO"),
      conditionReport: condition,
    };
    this.completedManifests.enqueueItem(manifest);

    // Eliminar de pendientes
    const idx = this.awaitingDeliveries
      .peekAll()
      .findIndex((o) => o.tradeableId === order.tradeableId);
    if (idx !== -1) this.awaitingDeliveries.spliceRemove(idx);

    return manifest;
  }

  getIntactDeliveries(): DeliveryManifest[] {
    return this.completedManifests.filterVault(
      (m) => m.conditionReport === "intact"
    );
  }

  getAwaitingDeliveries(): NexusQueue<MerchandiseOrder> {
    return this.awaitingDeliveries;
  }
  getCompletedManifests(): NexusQueue<DeliveryManifest> {
    return this.completedManifests;
  }
}

// ─────────────────────────────────────────────
// CONTROLADOR PRINCIPAL
// ─────────────────────────────────────────────

class FluxOrchestrator {
  shippingDept: ShippingNexus;
  brokerDept: BrokerVault;
  overseerDept: OverseerChamber;
  merchantDept: MerchantGuild;
  receiverDept: ReceiverPost;

  constructor() {
    this.shippingDept = new ShippingNexus();
    this.brokerDept = new BrokerVault();
    this.overseerDept = new OverseerChamber();
    this.merchantDept = new MerchantGuild();
    this.receiverDept = new ReceiverPost();
  }

  runFullCycleDemo(): string[] {
    const log: string[] = [];

    // 1. Shipping crea requisición
    const req = this.shippingDept.craftRequisition(
      "Laptops Dell XPS 15",
      4500000,
      "high"
    );
    log.push(`✅ Requisición creada: ${req.tradeableId} - ${req.tradeableLabel}`);

    // 2. Broker crea docket de cotización
    const docket = this.brokerDept.buildQuotationDocket(
      req,
      "TechCorp SAS",
      true
    );
    log.push(`📋 Docket RFQ creado: ${docket.tradeableId} - Necesita revisión: ${docket.requiresSupervisorStamp}`);

    // 3. Overseer evalúa
    const stamp = this.overseerDept.evaluateDocket(
      docket,
      "approved",
      "Presupuesto dentro del rango permitido"
    );
    log.push(`🔏 Stamp emitido: ${stamp.stampId} - Veredicto: ${stamp.verdict}`);

    // 4. Merchant recibe y forja orden
    this.merchantDept.receiveQuotation(docket);
    const order = this.merchantDept.forgeOrder(docket, "Bodega Central Norte");
    log.push(`📦 Orden forjada: ${order.tradeableId} - Batch: ${order.orderBatchCode}`);

    // 5. Avanzar etapas
    this.merchantDept.advanceOrderStage(order.tradeableId);
    this.merchantDept.advanceOrderStage(order.tradeableId);
    log.push(`🔄 Orden avanzada a etapa: ${order.currentStageTag}`);

    // 6. Factura
    const ledger = this.merchantDept.registerInvoice(order, "AgenteCobrador01");
    log.push(`🧾 Factura registrada: ${ledger.ledgerId} - Monto: $${ledger.invoiceAmount.toLocaleString()}`);

    // 7. Receiver confirma
    this.receiverDept.registerAwaitingOrder(order);
    const manifest = this.receiverDept.confirmReceipt(order, "RCV-007", "intact");
    log.push(`✔️ Entrega confirmada: ${manifest.manifestId} - Condición: ${manifest.conditionReport}`);

    return log;
  }

  getSystemSnapshot(): object {
    return {
      requisitions: this.shippingDept.getPendingRequisitions().vaultSize(),
      rfqQueue: this.brokerDept.getRFQQueue().vaultSize(),
      approvedDockets: this.overseerDept.getApproved().vaultSize(),
      rejectedDockets: this.overseerDept.getRejected().vaultSize(),
      activeOrders: this.merchantDept.getActiveOrders().vaultSize(),
      invoices: this.merchantDept.getInvoiceRegistry().vaultSize(),
      manifests: this.receiverDept.getCompletedManifests().vaultSize(),
      totalRevenue: this.merchantDept.getTotalRevenue(),
      approvalRate: this.overseerDept.getApprovalRate(),
    };
  }
}