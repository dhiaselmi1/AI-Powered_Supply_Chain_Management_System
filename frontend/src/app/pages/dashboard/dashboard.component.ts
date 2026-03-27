import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { StockService, DashboardSummary, StockUpdate } from '../../services/stock.service';
import { AuthService } from '../../services/auth.service';

interface Activity {
  sku: string;
  product: string;
  warehouse: string;
  type: string;
  qty: number;
  status: string;
  time: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="dashboard">

      <!-- Header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Dashboard</h1>
          <p class="page-sub">Suivi temps réel · {{ today }}</p>
        </div>
        <div class="header-actions">
          <div class="live-indicator" [class.active]="wsActive">
            <span class="live-dot"></span>
            <span>{{ wsActive ? 'Live' : 'Reconnexion' }}</span>
          </div>
          <button class="btn-primary" style="font-size:13px;padding:8px 16px;" (click)="refresh()">
            Actualiser
          </button>
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="kpi-grid" *ngIf="summary">

        <div class="kpi-card">
          <div class="kpi-icon teal">⬡</div>
          <div class="kpi-body">
            <span class="kpi-label">Produits actifs</span>
            <span class="kpi-value">{{ summary.total_products }}</span>
          </div>
          <div class="kpi-trend up">+0%</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon blue">⊟</div>
          <div class="kpi-body">
            <span class="kpi-label">Entrepôts</span>
            <span class="kpi-value">{{ summary.total_warehouses }}</span>
          </div>
        </div>

        <div class="kpi-card" [class.alert]="summary.critical_stock_count > 0">
          <div class="kpi-icon amber">⚠</div>
          <div class="kpi-body">
            <span class="kpi-label">Stocks critiques</span>
            <span class="kpi-value" [class.text-amber]="summary.critical_stock_count > 0">
              {{ summary.critical_stock_count }}
            </span>
          </div>
          <div class="kpi-trend down" *ngIf="summary.critical_stock_count > 0">Alerte</div>
        </div>

        <div class="kpi-card" [class.alert-red]="summary.out_of_stock_count > 0">
          <div class="kpi-icon red">✕</div>
          <div class="kpi-body">
            <span class="kpi-label">Ruptures</span>
            <span class="kpi-value" [class.text-red]="summary.out_of_stock_count > 0">
              {{ summary.out_of_stock_count }}
            </span>
          </div>
        </div>

        <div class="kpi-card wide">
          <div class="kpi-icon teal">€</div>
          <div class="kpi-body">
            <span class="kpi-label">Valeur totale du stock</span>
            <span class="kpi-value">
              {{ summary.total_stock_value | number:'1.0-0' }}
              <span class="kpi-unit">TND</span>
            </span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon purple">↕</div>
          <div class="kpi-body">
            <span class="kpi-label">Mouvements aujourd'hui</span>
            <span class="kpi-value">{{ summary.movements_today }}</span>
          </div>
        </div>

      </div>

      <!-- Skeleton loader -->
      <div class="kpi-grid" *ngIf="!summary">
        <div class="kpi-card skeleton" *ngFor="let i of [1,2,3,4,5,6]"></div>
      </div>

      <!-- Deux colonnes du bas -->
      <div class="bottom-grid">

        <!-- Flux temps réel -->
        <div class="card activity-card">
          <div class="section-header">
            <h2 class="section-title">Flux temps réel</h2>
            <span class="badge badge-ok" *ngIf="wsActive">WebSocket</span>
          </div>

          <div class="activity-list">
            <div class="empty-state" *ngIf="activities.length === 0">
              <span class="empty-icon">↻</span>
              <p>En attente de mouvements de stock…</p>
            </div>

            <div
              class="activity-row"
              *ngFor="let a of activities; let i = index"
              [class.new]="i === 0 && newFlash"
            >
              <div class="activity-type" [ngClass]="'type-' + a.type">
                {{ typeLabel(a.type) }}
              </div>
              <div class="activity-info">
                <span class="activity-sku mono">{{ a.sku }}</span>
                <span class="activity-name">{{ a.product }}</span>
              </div>
              <div class="activity-warehouse text-muted">{{ a.warehouse }}</div>
              <div class="activity-qty" [class.qty-out]="a.qty < 0">
                {{ a.qty > 0 ? '+' : '' }}{{ a.qty }}
              </div>
              <span class="badge" [ngClass]="'badge-' + a.status">{{ statusLabel(a.status) }}</span>
              <span class="activity-time text-muted mono">{{ a.time }}</span>
            </div>
          </div>
        </div>

        <!-- Alertes stock -->
        <div class="card alerts-card">
          <div class="section-header">
            <h2 class="section-title">Alertes stock</h2>
            <span class="badge badge-critical" *ngIf="alertCount > 0">{{ alertCount }}</span>
          </div>

          <div class="alert-list">
            <div class="empty-state" *ngIf="alerts.length === 0">
              <span class="empty-icon" style="color:var(--teal)">✓</span>
              <p>Tous les stocks sont OK</p>
            </div>

            <div class="alert-row" *ngFor="let a of alerts" [class.critical]="a.status === 'critical'">
              <div class="alert-left">
                <span class="alert-sku mono">{{ a.product_sku }}</span>
                <span class="alert-name">{{ a.product_name }}</span>
                <span class="alert-wh text-muted">{{ a.warehouse_name }}</span>
              </div>
              <div class="alert-right">
                <span class="badge" [ngClass]="'badge-' + a.status">{{ statusLabel(a.status) }}</span>
                <div class="stock-bar-wrap">
                  <div
                    class="stock-bar"
                    [style.width.%]="barWidth(a.quantity, a.reorder_point)"
                    [ngClass]="'bar-' + a.status"
                  ></div>
                </div>
                <span class="alert-qty" [class.text-red]="a.status === 'critical'">
                  {{ a.quantity }} / {{ a.reorder_point }}
                </span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  `,
  styles: [`
    .dashboard {
      padding: 28px 32px;
      max-width: 1400px;
      display: flex; flex-direction: column; gap: 24px;
    }

    /* Header */
    .page-header {
      display: flex; align-items: flex-start; justify-content: space-between;
      gap: 16px;
    }
    .page-title { font-size: 22px; font-weight: 600; color: var(--text-primary); line-height: 1.2; }
    .page-sub   { font-size: 12px; color: var(--text-muted); margin-top: 3px; }
    .header-actions { display: flex; align-items: center; gap: 10px; }

    .live-indicator {
      display: flex; align-items: center; gap: 6px;
      padding: 6px 12px; border-radius: 20px;
      background: var(--bg-card); border: 1px solid var(--border);
      font-size: 12px; color: var(--text-muted);
    }
    .live-dot {
      width: 6px; height: 6px; border-radius: 50%;
      background: var(--text-muted); flex-shrink: 0;
    }
    .live-indicator.active { border-color: rgba(0,212,170,0.2); color: var(--teal); }
    .live-indicator.active .live-dot {
      background: var(--teal);
      animation: pulse-ws 2s ease-in-out infinite;
      box-shadow: 0 0 6px var(--teal-glow);
    }
    @keyframes pulse-ws {
      0%,100% { box-shadow: 0 0 4px var(--teal-glow); }
      50%     { box-shadow: 0 0 10px var(--teal-glow); }
    }

    /* KPI Grid */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 12px;
    }
    .kpi-card {
      background: var(--bg-card); border: 1px solid var(--border);
      border-radius: var(--radius-lg); padding: 18px 16px;
      display: flex; align-items: center; gap: 14px;
      position: relative; overflow: hidden;
      transition: border-color 0.2s;
    }
    .kpi-card.wide { grid-column: span 2; }
    .kpi-card.alert { border-color: rgba(245,158,11,0.3); }
    .kpi-card.alert-red { border-color: rgba(244,63,94,0.3); }

    .kpi-icon {
      width: 36px; height: 36px; border-radius: 10px;
      display: flex; align-items: center; justify-content: center;
      font-size: 16px; flex-shrink: 0;
    }
    .kpi-icon.teal   { background: var(--teal-dim); color: var(--teal); }
    .kpi-icon.blue   { background: var(--blue-dim); color: var(--blue); }
    .kpi-icon.amber  { background: var(--amber-dim); color: var(--amber); }
    .kpi-icon.red    { background: var(--red-dim); color: var(--red); }
    .kpi-icon.purple { background: rgba(167,139,250,0.12); color: var(--purple); }

    .kpi-body { flex: 1; display: flex; flex-direction: column; }
    .kpi-label { font-size: 11px; color: var(--text-muted); line-height: 1.3; }
    .kpi-value {
      font-size: 22px; font-weight: 600;
      color: var(--text-primary); line-height: 1.2;
    }
    .kpi-unit { font-size: 12px; color: var(--text-muted); margin-left: 4px; }
    .kpi-trend {
      font-size: 10px; font-family: var(--font-mono);
      padding: 2px 6px; border-radius: 4px; align-self: flex-start;
    }
    .kpi-trend.up   { background: var(--teal-dim); color: var(--teal); }
    .kpi-trend.down { background: var(--amber-dim); color: var(--amber); }

    .skeleton { height: 80px; animation: shimmer 1.4s ease-in-out infinite; }
    @keyframes shimmer {
      0%,100% { opacity: 0.4; } 50% { opacity: 0.7; }
    }

    /* Bottom Grid */
    .bottom-grid {
      display: grid; grid-template-columns: 1fr 360px; gap: 16px;
    }

    /* Section header */
    .section-header {
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 14px;
    }
    .section-title { font-size: 14px; font-weight: 500; color: var(--text-primary); }

    /* Activity */
    .activity-card, .alerts-card { padding: 18px 20px; }
    .activity-list { display: flex; flex-direction: column; gap: 0; }

    .empty-state {
      padding: 32px; text-align: center;
      display: flex; flex-direction: column; align-items: center; gap: 10px;
    }
    .empty-icon { font-size: 28px; color: var(--text-muted); }
    .empty-state p { font-size: 13px; color: var(--text-muted); }

    .activity-row {
      display: flex; align-items: center; gap: 10px;
      padding: 10px 8px; border-radius: var(--radius-md);
      transition: background 0.15s;
      border-bottom: 1px solid var(--border);
    }
    .activity-row:last-child { border-bottom: none; }
    .activity-row:hover { background: var(--bg-hover); }
    .activity-row.new { animation: flash-new 0.6s ease; }
    @keyframes flash-new {
      0% { background: var(--teal-dim); }
      100% { background: transparent; }
    }

    .activity-type {
      font-size: 10px; font-weight: 600; padding: 2px 6px;
      border-radius: 4px; text-transform: uppercase; letter-spacing: 0.06em;
      flex-shrink: 0;
    }
    .type-in         { background: var(--teal-dim); color: var(--teal); }
    .type-out        { background: var(--red-dim); color: var(--red); }
    .type-adjustment { background: var(--blue-dim); color: var(--blue); }
    .type-transfer   { background: var(--amber-dim); color: var(--amber); }

    .activity-info { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .activity-sku  { font-size: 11px; color: var(--teal); }
    .activity-name { font-size: 12px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .activity-warehouse { font-size: 11px; min-width: 80px; }
    .activity-qty  { font-size: 13px; font-weight: 600; font-family: var(--font-mono); min-width: 40px; text-align: right; color: var(--teal); }
    .activity-qty.qty-out { color: var(--red); }
    .activity-time { font-size: 10px; min-width: 48px; text-align: right; }

    /* Alerts */
    .alert-list { display: flex; flex-direction: column; gap: 8px; }
    .alert-row {
      display: flex; align-items: flex-start; justify-content: space-between; gap: 10px;
      padding: 10px 12px; border-radius: var(--radius-md);
      border: 1px solid var(--border);
      background: var(--bg-card-2);
    }
    .alert-row.critical { border-color: rgba(244,63,94,0.2); background: rgba(244,63,94,0.04); }
    .alert-left { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
    .alert-sku  { font-size: 11px; color: var(--teal); }
    .alert-name { font-size: 12px; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .alert-wh   { font-size: 11px; }

    .alert-right {
      display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0;
    }
    .stock-bar-wrap {
      width: 80px; height: 4px; background: var(--bg-hover);
      border-radius: 2px; overflow: hidden;
    }
    .stock-bar {
      height: 100%; border-radius: 2px;
      transition: width 0.4s;
    }
    .bar-ok       { background: var(--teal); }
    .bar-low      { background: var(--amber); }
    .bar-critical { background: var(--red); }
    .bar-out_of_stock { background: var(--text-muted); width: 0 !important; }
    .alert-qty    { font-size: 11px; font-family: var(--font-mono); color: var(--text-secondary); }

    @media (max-width: 900px) {
      .bottom-grid { grid-template-columns: 1fr; }
      .kpi-card.wide { grid-column: span 1; }
    }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy {
  summary: DashboardSummary | null = null;
  activities: Activity[] = [];
  alerts: any[] = [];
  alertCount = 0;
  wsActive = false;
  newFlash = false;
  today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

  private subs = new Subscription();

  constructor(private stockSvc: StockService, private auth: AuthService) {}

  ngOnInit(): void {
    this.refresh();
    this.loadAlerts();

    const token = this.auth.getToken();
    if (token) {
      this.stockSvc.connectWebSocket(token);
      this.wsActive = true;
      this.subs.add(
        this.stockSvc.getStockUpdates().subscribe(msg => {
          if (msg.type === 'stock_update') this.handleStockUpdate(msg);
        })
      );
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.stockSvc.disconnectWebSocket();
  }

  refresh(): void {
    this.stockSvc.getDashboardSummary().subscribe(s => this.summary = s);
  }

  loadAlerts(): void {
    this.stockSvc.getAlerts().subscribe(res => {
      this.alerts = res.items.slice(0, 8);
      this.alertCount = res.count;
    });
  }

  handleStockUpdate(msg: StockUpdate): void {
    const d = msg.data;
    const now = new Date();
    this.activities.unshift({
      sku: d.product_sku,
      product: d.product_name,
      warehouse: d.warehouse_name,
      type: d.movement_type,
      qty: d.quantity_after,
      status: d.status,
      time: now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    });
    if (this.activities.length > 20) this.activities.pop();
    this.newFlash = true;
    setTimeout(() => this.newFlash = false, 700);
    this.refresh();
  }

  typeLabel(t: string): string {
    return { in: 'Entrée', out: 'Sortie', transfer: 'Transfert', adjustment: 'Ajust.', loss: 'Perte' }[t] ?? t;
  }

  statusLabel(s: string): string {
    return { ok: 'OK', low: 'Bas', critical: 'Critique', out_of_stock: 'Rupture' }[s] ?? s;
  }

  barWidth(qty: number, reorder: number): number {
    if (reorder === 0) return 100;
    return Math.min(100, Math.round((qty / (reorder * 2)) * 100));
  }
}
