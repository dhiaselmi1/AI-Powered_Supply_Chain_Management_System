import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, Subject, BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';

export interface StockItem {
  id: number;
  product: number;
  product_name: string;
  product_sku: string;
  warehouse: number;
  warehouse_name: string;
  quantity: number;
  reorder_point: number;
  is_below_reorder_point: boolean;
  status: 'ok' | 'low' | 'critical' | 'out_of_stock';
  updated_at: string;
}

export interface Warehouse {
  id: number;
  name: string;
  location: string;
  latitude: number;
  longitude: number;
  capacity: number;
  current_stock_count: number;
  occupancy_rate: number;
}

export interface DashboardSummary {
  total_products: number;
  total_warehouses: number;
  critical_stock_count: number;
  out_of_stock_count: number;
  total_stock_value: number;
  movements_today: number;
}

export interface StockUpdate {
  type: string;
  data: {
    stock_item_id: number;
    product_sku: string;
    product_name: string;
    warehouse_name: string;
    quantity_after: number;
    movement_type: string;
    status: string;
    timestamp: string;
  };
}

@Injectable({ providedIn: 'root' })
export class StockService {
  private apiUrl = environment.apiUrl;
  private ws: WebSocket | null = null;
  private stockUpdates$ = new Subject<StockUpdate>();

  constructor(private http: HttpClient) {}

  // ── REST API ──────────────────────────────────────────

  getDashboardSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${this.apiUrl}/stocks/dashboard/summary/`);
  }

  getWarehouses(): Observable<{ results: Warehouse[] }> {
    return this.http.get<{ results: Warehouse[] }>(`${this.apiUrl}/stocks/warehouses/`);
  }

  getStockItems(warehouseId?: number, status?: string): Observable<{ results: StockItem[] }> {
    let params = new HttpParams();
    if (warehouseId) params = params.set('warehouse', warehouseId);
    if (status) params = params.set('status', status);
    return this.http.get<{ results: StockItem[] }>(`${this.apiUrl}/stocks/items/`, { params });
  }

  getAlerts(): Observable<{ count: number; items: StockItem[] }> {
    return this.http.get<{ count: number; items: StockItem[] }>(`${this.apiUrl}/stocks/items/alerts/`);
  }

  createMovement(data: {
    stock_item: number;
    movement_type: string;
    quantity: number;
    reference?: string;
    note?: string;
  }): Observable<any> {
    return this.http.post(`${this.apiUrl}/stocks/movements/`, data);
  }

  // ── WebSocket temps réel ──────────────────────────────

  connectWebSocket(token: string): void {
    if (this.ws) return;
    this.ws = new WebSocket(`${environment.wsUrl}/stocks/?token=${token}`);

    this.ws.onmessage = (event) => {
      const msg: StockUpdate = JSON.parse(event.data);
      this.stockUpdates$.next(msg);
    };

    this.ws.onclose = () => {
      this.ws = null;
      // Reconnexion automatique après 3s
      setTimeout(() => this.connectWebSocket(token), 3000);
    };

    // Ping keepalive toutes les 30s
    setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping' }));
      }
    }, 30000);
  }

  getStockUpdates(): Observable<StockUpdate> {
    return this.stockUpdates$.asObservable();
  }

  disconnectWebSocket(): void {
    this.ws?.close();
    this.ws = null;
  }
}
