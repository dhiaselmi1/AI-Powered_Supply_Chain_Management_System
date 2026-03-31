import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Supplier {
    id: number;
    name: string;
    contact_name: string;
    email: string;
    phone: string;
    performance_score: number;
    is_active: boolean;
}

export interface OrderItem {
    id: number;
    product: number;
    product_sku: string;
    product_name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    received_quantity: number | null;
    is_fully_received: boolean;
}

export type OrderStatus =
    'draft' | 'pending' | 'approved' | 'sent' | 'received' | 'rejected';

export interface PurchaseOrder {
    id: number;
    reference: string;
    supplier: number;
    supplier_name: string;
    warehouse: number;
    warehouse_name: string;
    status: OrderStatus;
    status_label: string;
    source: 'manual' | 'automatic';
    total_amount: number;
    items_count: number;
    expected_delivery: string | null;
    submitted_at: string | null;
    approved_at: string | null;
    sent_at: string | null;
    received_at: string | null;
    created_by: number;
    created_by_name: string;
    approved_by_name: string | null;
    note: string;
    rejection_reason: string;
    items: OrderItem[];
    created_at: string;
    updated_at: string;
}

export interface OrderStats {
    total: number;
    draft: number;
    pending: number;
    approved: number;
    sent: number;
    received: number;
    rejected: number;
    total_value: number;
}

export interface OrderWsEvent {
    type: 'order_update' | 'connection_established';
    data?: {
        event: string;
        order_id: number;
        reference: string;
        status: OrderStatus;
        status_label: string;
        supplier: string;
        warehouse: string;
        total_amount: string;
        timestamp: string;
    };
}

@Injectable({ providedIn: 'root' })
export class OrderService {
    private base = environment.apiUrl;
    private ws: WebSocket | null = null;
    private wsEvents$ = new Subject<OrderWsEvent>();

    constructor(private http: HttpClient) {}

    // ── Suppliers ──────────────────────────────────────────────────

    getSuppliers(): Observable<{ results: Supplier[] }> {
        return this.http.get<{ results: Supplier[] }>(`${this.base}/orders/suppliers/`);
    }

    // ── Purchase Orders ────────────────────────────────────────────

    getOrders(filters?: {
        status?: string;
        supplier?: number;
        warehouse?: number;
    }): Observable<{ results: PurchaseOrder[] }> {
        let params = new HttpParams();
        if (filters?.status)    params = params.set('status', filters.status);
        if (filters?.supplier)  params = params.set('supplier', filters.supplier);
        if (filters?.warehouse) params = params.set('warehouse', filters.warehouse);
        return this.http.get<{ results: PurchaseOrder[] }>(
            `${this.base}/orders/purchase-orders/`, { params }
        );
    }

    getOrder(id: number): Observable<PurchaseOrder> {
        return this.http.get<PurchaseOrder>(
            `${this.base}/orders/purchase-orders/${id}/`
        );
    }

    getStats(): Observable<OrderStats> {
        return this.http.get<OrderStats>(
            `${this.base}/orders/purchase-orders/stats/`
        );
    }

    createOrder(data: {
        supplier: number;
        warehouse: number;
        source: string;
        expected_delivery?: string;
        note?: string;
        items: { product: number; quantity: number; unit_price: number }[];
    }): Observable<PurchaseOrder> {
        return this.http.post<PurchaseOrder>(
            `${this.base}/orders/purchase-orders/`, data
        );
    }

    // ── Workflow actions ───────────────────────────────────────────

    submit(id: number): Observable<PurchaseOrder> {
        return this.http.post<PurchaseOrder>(
            `${this.base}/orders/purchase-orders/${id}/submit/`, {}
        );
    }

    approve(id: number): Observable<PurchaseOrder> {
        return this.http.post<PurchaseOrder>(
            `${this.base}/orders/purchase-orders/${id}/approve/`, {}
        );
    }

    reject(id: number, reason: string): Observable<PurchaseOrder> {
        return this.http.post<PurchaseOrder>(
            `${this.base}/orders/purchase-orders/${id}/reject/`, { reason }
        );
    }

    markSent(id: number): Observable<PurchaseOrder> {
        return this.http.post<PurchaseOrder>(
            `${this.base}/orders/purchase-orders/${id}/mark_sent/`, {}
        );
    }

    receive(
        id: number,
        items: { order_item_id: number; received_qty: number }[]
    ): Observable<PurchaseOrder> {
        return this.http.post<PurchaseOrder>(
            `${this.base}/orders/purchase-orders/${id}/receive/`, { items }
        );
    }

    autoGenerate(supplierId: number, warehouseId?: number): Observable<any> {
        const body: any = { supplier_id: supplierId };
        if (warehouseId) body['warehouse_id'] = warehouseId;
        return this.http.post(
            `${this.base}/orders/purchase-orders/auto_generate/`, body
        );
    }

    // ── WebSocket temps réel ───────────────────────────────────────

    connectWebSocket(token: string): void {
        if (this.ws) return;
        this.ws = new WebSocket(`${environment.wsUrl}/orders/?token=${token}`);

        this.ws.onmessage = (event) => {
            const msg: OrderWsEvent = JSON.parse(event.data);
            this.wsEvents$.next(msg);
        };

        this.ws.onclose = () => {
            this.ws = null;
            setTimeout(() => this.connectWebSocket(token), 3000);
        };

        setInterval(() => {
            if (this.ws?.readyState === WebSocket.OPEN) {
                this.ws.send(JSON.stringify({ type: 'ping' }));
            }
        }, 30000);
    }

    getWsEvents(): Observable<OrderWsEvent> {
        return this.wsEvents$.asObservable();
    }

    disconnectWebSocket(): void {
        this.ws?.close();
        this.ws = null;
    }
}