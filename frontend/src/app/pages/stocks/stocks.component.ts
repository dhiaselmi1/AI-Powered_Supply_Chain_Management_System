import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StockService, StockItem } from '../../services/stock.service';

@Component({
  selector: 'app-stocks',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="stocks-page">

      <!-- Header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Stocks</h1>
          <p class="page-sub">{{ filtered.length }} articles · mis à jour en temps réel</p>
        </div>
        <button class="btn-primary" style="font-size:13px;padding:8px 16px;" (click)="load()">
          Actualiser
        </button>
      </div>

      <!-- Filtres -->
      <div class="filters-bar card">
        <input
          class="form-input search-input"
          type="text"
          placeholder="Rechercher SKU, produit, entrepôt…"
          [(ngModel)]="search"
          (ngModelChange)="applyFilter()"
        />

        <div class="filter-pills">
          <button
            *ngFor="let f of statusFilters"
            class="filter-pill"
            [class.active]="activeFilter === f.value"
            (click)="setFilter(f.value)"
          >
            <span class="pill-dot" [ngClass]="'dot-' + f.value"></span>
            {{ f.label }}
            <span class="pill-count" *ngIf="f.count > 0">{{ f.count }}</span>
          </button>
        </div>
      </div>

      <!-- Tableau -->
      <div class="card table-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th (click)="sort('product_sku')" class="sortable">
                  SKU <span class="sort-icon">{{ sortIcon('product_sku') }}</span>
                </th>
                <th (click)="sort('product_name')" class="sortable">
                  Produit <span class="sort-icon">{{ sortIcon('product_name') }}</span>
                </th>
                <th>Entrepôt</th>
                <th (click)="sort('quantity')" class="sortable" style="text-align:right">
                  Quantité <span class="sort-icon">{{ sortIcon('quantity') }}</span>
                </th>
                <th style="text-align:right">Seuil</th>
                <th>Niveau</th>
                <th>Statut</th>
                <th style="text-align:right">Mise à jour</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of paginated; trackBy: trackById">
                <td><span class="sku-cell mono">{{ item.product_sku }}</span></td>
                <td>
                  <span class="product-name">{{ item.product_name }}</span>
                </td>
                <td>
                  <span class="warehouse-tag">{{ item.warehouse_name }}</span>
                </td>
                <td style="text-align:right">
                  <span class="qty-value" [ngClass]="'qty-' + item.status">
                    {{ item.quantity | number }}
                  </span>
                </td>
                <td style="text-align:right">
                  <span class="text-muted mono" style="font-size:12px">{{ item.reorder_point }}</span>
                </td>
                <td>
                  <div class="mini-bar-wrap">
                    <div
                      class="mini-bar"
                      [style.width.%]="barPct(item)"
                      [ngClass]="'bar-' + item.status"
                    ></div>
                  </div>
                </td>
                <td>
                  <span class="badge" [ngClass]="'badge-' + item.status">
                    {{ statusLabel(item.status) }}
                  </span>
                </td>
                <td style="text-align:right">
                  <span class="text-muted mono" style="font-size:11px">
                    {{ item.updated_at | date:'dd/MM HH:mm' }}
                  </span>
                </td>
              </tr>

              <!-- Empty -->
              <tr *ngIf="paginated.length === 0">
                <td colspan="8">
                  <div class="table-empty">
                    <span>Aucun stock trouvé</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div class="pagination" *ngIf="totalPages > 1">
          <button class="page-btn" [disabled]="page === 1" (click)="page = page-1; paginate()">←</button>
          <span class="page-info">{{ page }} / {{ totalPages }}</span>
          <button class="page-btn" [disabled]="page === totalPages" (click)="page = page+1; paginate()">→</button>
        </div>
      </div>

    </div>
  `,
  styles: [`
    .stocks-page {
      padding: 28px 32px;
      display: flex; flex-direction: column; gap: 20px;
      max-width: 1400px;
    }

    .page-header {
      display: flex; align-items: flex-start; justify-content: space-between; gap: 16px;
    }
    .page-title { font-size: 22px; font-weight: 600; color: var(--text-primary); }
    .page-sub   { font-size: 12px; color: var(--text-muted); margin-top: 3px; }

    /* Filters */
    .filters-bar {
      display: flex; align-items: center; gap: 14px;
      padding: 14px 18px; flex-wrap: wrap;
    }
    .search-input { max-width: 280px; padding: 8px 12px; }

    .filter-pills { display: flex; gap: 6px; flex-wrap: wrap; }
    .filter-pill {
      display: flex; align-items: center; gap: 5px;
      padding: 5px 12px; border-radius: 20px;
      background: var(--bg-card-2); border: 1px solid var(--border);
      color: var(--text-secondary); font-size: 12px; cursor: pointer;
      transition: all 0.15s; white-space: nowrap;
    }
    .filter-pill:hover { border-color: var(--border-light); color: var(--text-primary); }
    .filter-pill.active { background: var(--teal-dim); border-color: rgba(0,212,170,0.3); color: var(--teal); }

    .pill-dot {
      width: 6px; height: 6px; border-radius: 50%;
    }
    .dot-all      { background: var(--text-muted); }
    .dot-ok       { background: var(--teal); }
    .dot-low      { background: var(--amber); }
    .dot-critical { background: var(--red); animation: pulse-dot 1.2s ease-in-out infinite; }
    .dot-out_of_stock { background: var(--text-muted); }
    @keyframes pulse-dot {
      0%,100% { opacity:1; } 50% { opacity:0.3; }
    }
    .pill-count {
      background: var(--red); color: #fff;
      font-size: 10px; padding: 0 5px; border-radius: 8px; min-width: 16px; text-align: center;
    }

    /* Table card */
    .table-card { padding: 0; overflow: hidden; }
    .table-wrap  { overflow-x: auto; }

    th.sortable { cursor: pointer; user-select: none; }
    th.sortable:hover { color: var(--teal); }
    .sort-icon { font-size: 10px; color: var(--text-muted); }

    .sku-cell { color: var(--teal); font-size: 12px; }
    .product-name { font-size: 13px; color: var(--text-primary); }
    .warehouse-tag {
      font-size: 11px; color: var(--text-secondary);
      background: var(--bg-hover); border-radius: 4px;
      padding: 2px 7px;
    }

    .qty-value { font-family: var(--font-mono); font-size: 14px; font-weight: 500; }
    .qty-ok       { color: var(--teal); }
    .qty-low      { color: var(--amber); }
    .qty-critical { color: var(--red); }
    .qty-out_of_stock { color: var(--text-muted); }

    .mini-bar-wrap {
      width: 72px; height: 4px; background: var(--bg-hover);
      border-radius: 2px; overflow: hidden;
    }
    .mini-bar { height: 100%; border-radius: 2px; transition: width 0.3s; }
    .bar-ok       { background: var(--teal); }
    .bar-low      { background: var(--amber); }
    .bar-critical { background: var(--red); }
    .bar-out_of_stock { background: transparent; }

    .table-empty {
      padding: 40px; text-align: center;
      color: var(--text-muted); font-size: 13px;
    }

    /* Pagination */
    .pagination {
      display: flex; align-items: center; justify-content: center; gap: 12px;
      padding: 14px; border-top: 1px solid var(--border);
    }
    .page-btn {
      background: var(--bg-card-2); border: 1px solid var(--border);
      color: var(--text-secondary); padding: 6px 14px;
      border-radius: var(--radius-md); cursor: pointer;
      font-size: 13px; transition: all 0.15s;
    }
    .page-btn:hover:not(:disabled) { border-color: var(--teal); color: var(--teal); }
    .page-btn:disabled { opacity: 0.3; cursor: not-allowed; }
    .page-info { font-size: 13px; color: var(--text-secondary); min-width: 60px; text-align: center; }
  `]
})
export class StocksComponent implements OnInit {
  all: StockItem[] = [];
  filtered: StockItem[] = [];
  paginated: StockItem[] = [];

  search = '';
  activeFilter = 'all';
  sortCol = 'product_sku';
  sortAsc = true;
  page = 1;
  pageSize = 15;
  totalPages = 1;

  statusFilters = [
    { value: 'all',          label: 'Tous',     count: 0 },
    { value: 'ok',           label: 'OK',        count: 0 },
    { value: 'low',          label: 'Bas',       count: 0 },
    { value: 'critical',     label: 'Critique',  count: 0 },
    { value: 'out_of_stock', label: 'Rupture',   count: 0 },
  ];

  constructor(private stockSvc: StockService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.stockSvc.getStockItems().subscribe(res => {
      this.all = res.results;
      this.updateCounts();
      this.applyFilter();
    });
  }

  updateCounts(): void {
    this.statusFilters[1].count = this.all.filter(i => i.status === 'ok').length;
    this.statusFilters[2].count = this.all.filter(i => i.status === 'low').length;
    this.statusFilters[3].count = this.all.filter(i => i.status === 'critical').length;
    this.statusFilters[4].count = this.all.filter(i => i.status === 'out_of_stock').length;
  }

  applyFilter(): void {
    let data = [...this.all];
    if (this.activeFilter !== 'all') data = data.filter(i => i.status === this.activeFilter);
    if (this.search.trim()) {
      const q = this.search.toLowerCase();
      data = data.filter(i =>
        i.product_sku.toLowerCase().includes(q) ||
        i.product_name.toLowerCase().includes(q) ||
        i.warehouse_name.toLowerCase().includes(q)
      );
    }
    data.sort((a, b) => {
      const av = (a as any)[this.sortCol];
      const bv = (b as any)[this.sortCol];
      if (av < bv) return this.sortAsc ? -1 : 1;
      if (av > bv) return this.sortAsc ? 1 : -1;
      return 0;
    });
    this.filtered = data;
    this.page = 1;
    this.paginate();
  }

  paginate(): void {
    this.totalPages = Math.max(1, Math.ceil(this.filtered.length / this.pageSize));
    const start = (this.page - 1) * this.pageSize;
    this.paginated = this.filtered.slice(start, start + this.pageSize);
  }

  setFilter(v: string): void { this.activeFilter = v; this.applyFilter(); }

  sort(col: string): void {
    if (this.sortCol === col) this.sortAsc = !this.sortAsc;
    else { this.sortCol = col; this.sortAsc = true; }
    this.applyFilter();
  }

  sortIcon(col: string): string {
    if (this.sortCol !== col) return '↕';
    return this.sortAsc ? '↑' : '↓';
  }

  barPct(item: StockItem): number {
    if (item.reorder_point === 0) return 100;
    return Math.min(100, Math.round((item.quantity / (item.reorder_point * 2)) * 100));
  }

  statusLabel(s: string): string {
    return { ok: 'OK', low: 'Bas', critical: 'Critique', out_of_stock: 'Rupture' }[s] ?? s;
  }

  trackById(_: number, item: StockItem): number { return item.id; }
}
