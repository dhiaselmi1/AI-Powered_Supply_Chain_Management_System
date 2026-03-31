import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import {
    OrderService,
    PurchaseOrder,
    OrderStats,
    Supplier,
    OrderStatus,
} from '../../services/order.service';
import { AuthService } from '../../services/auth.service';
import { WarehouseService } from '../../services/warehouse.service';

@Component({
    selector: 'app-orders',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterModule],
    template: `
    <div class="orders-page">

      <!-- Header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Commandes fournisseurs</h1>
          <p class="page-sub">{{ filtered.length }} commande(s) · UC3</p>
        </div>
        <div class="header-actions">
          <button class="btn-secondary" (click)="showAutoModal = true">
            Génération auto
          </button>
          <button class="btn-primary" (click)="showCreateModal = true">
            + Nouvelle commande
          </button>
        </div>
      </div>

      <!-- Stats KPIs -->
      <div class="stats-row" *ngIf="stats">
        <div class="stat-card" *ngFor="let s of statCards"
          [class.active]="activeFilter === s.status"
          (click)="setFilter(s.status)">
          <span class="stat-val" [ngClass]="s.color">{{ stats[s.key] }}</span>
          <span class="stat-label">{{ s.label }}</span>
        </div>
        <div class="stat-card wide">
          <span class="stat-val text-teal">
            {{ stats.total_value | number:'1.0-0' }}
            <span class="stat-unit">TND</span>
          </span>
          <span class="stat-label">Valeur totale</span>
        </div>
      </div>

      <!-- Filtres -->
      <div class="filters-bar card">
        <input
          class="form-input search-input"
          type="text"
          placeholder="Référence, fournisseur…"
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
          </button>
        </div>
        <div class="live-badge" [class.on]="wsConnected">
          <span class="live-dot"></span>
          {{ wsConnected ? 'Live' : 'Off' }}
        </div>
      </div>

      <!-- Tableau -->
      <div class="card table-card">
        <table class="data-table">
          <thead>
            <tr>
              <th>Référence</th>
              <th>Fournisseur</th>
              <th>Entrepôt</th>
              <th>Articles</th>
              <th style="text-align:right">Montant</th>
              <th>Source</th>
              <th>Statut</th>
              <th>Livraison</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let o of paginated; trackBy: trackById"
              [class.row-new]="newOrderId === o.id">
              <td><span class="ref-cell mono">{{ o.reference }}</span></td>
              <td>{{ o.supplier_name }}</td>
              <td><span class="wh-tag">{{ o.warehouse_name }}</span></td>
              <td class="text-center">{{ o.items_count }}</td>
              <td style="text-align:right">
                <span class="mono">{{ o.total_amount | number:'1.2-2' }}</span>
              </td>
              <td>
                <span class="source-badge" [ngClass]="'src-' + o.source">
                  {{ o.source === 'automatic' ? 'Auto' : 'Manuel' }}
                </span>
              </td>
              <td>
                <span class="badge" [ngClass]="statusClass(o.status)">
                  {{ o.status_label }}
                </span>
              </td>
              <td>
                <span class="text-muted" style="font-size:11px">
                  {{ o.expected_delivery
                      ? (o.expected_delivery | date:'dd/MM/yyyy')
                      : '—' }}
                </span>
              </td>
              <td>
                <div class="action-btns">
                  <button *ngIf="o.status === 'draft'"
                    class="act-btn act-submit"
                    (click)="doAction(o, 'submit')" title="Soumettre">▶
                  </button>
                  <button *ngIf="o.status === 'pending'"
                    class="act-btn act-approve"
                    (click)="doAction(o, 'approve')" title="Approuver">✓
                  </button>
                  <button *ngIf="o.status === 'pending'"
                    class="act-btn act-reject"
                    (click)="openRejectModal(o)" title="Rejeter">✕
                  </button>
                  <button *ngIf="o.status === 'approved'"
                    class="act-btn act-send"
                    (click)="doAction(o, 'mark_sent')" title="Marquer envoyé">→
                  </button>
                  <button *ngIf="o.status === 'sent'"
                    class="act-btn act-receive"
                    (click)="openReceiveModal(o)" title="Réceptionner">↓
                  </button>
                  <button class="act-btn act-view"
                    (click)="openDetail(o)" title="Détails">⊙
                  </button>
                </div>
              </td>
            </tr>
            <tr *ngIf="paginated.length === 0">
              <td colspan="9">
                <div class="table-empty">Aucune commande trouvée</div>
              </td>
            </tr>
          </tbody>
        </table>

        <div class="pagination" *ngIf="totalPages > 1">
          <button class="page-btn" [disabled]="page === 1"
            (click)="page = page - 1; paginate()">←</button>
          <span class="page-info">{{ page }} / {{ totalPages }}</span>
          <button class="page-btn" [disabled]="page === totalPages"
            (click)="page = page + 1; paginate()">→</button>
        </div>
      </div>

      <!-- Modal Détail -->
      <div class="modal-overlay" *ngIf="detailOrder"
        (click)="detailOrder = null">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h2 class="modal-title">{{ detailOrder.reference }}</h2>
              <p class="modal-sub">
                {{ detailOrder.supplier_name }} · {{ detailOrder.warehouse_name }}
              </p>
            </div>
            <button class="close-btn" (click)="detailOrder = null">✕</button>
          </div>

          <div class="timeline">
            <div class="tl-step"
              *ngFor="let step of timelineSteps(detailOrder)"
              [class.done]="step.done"
              [class.current]="step.current">
              <div class="tl-dot"></div>
              <div class="tl-info">
                <span class="tl-label">{{ step.label }}</span>
                <span class="tl-date" *ngIf="step.date">
                  {{ step.date | date:'dd/MM HH:mm' }}
                </span>
              </div>
            </div>
          </div>

          <div class="detail-items">
            <span class="detail-section-label">Articles commandés</span>
            <table class="data-table" style="margin-top:8px">
              <thead>
                <tr>
                  <th>SKU</th><th>Produit</th>
                  <th style="text-align:right">Qté</th>
                  <th style="text-align:right">Prix unit.</th>
                  <th style="text-align:right">Total</th>
                  <th style="text-align:right">Reçu</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of detailOrder.items">
                  <td>
                    <span class="mono text-teal" style="font-size:11px">
                      {{ item.product_sku }}
                    </span>
                  </td>
                  <td>{{ item.product_name }}</td>
                  <td style="text-align:right" class="mono">{{ item.quantity }}</td>
                  <td style="text-align:right" class="mono">
                    {{ item.unit_price | number:'1.2-2' }}
                  </td>
                  <td style="text-align:right" class="mono">
                    {{ item.line_total | number:'1.2-2' }}
                  </td>
                  <td style="text-align:right">
                    <span *ngIf="item.received_quantity !== null"
                      class="mono"
                      [class.text-teal]="item.is_fully_received"
                      [class.text-amber]="!item.is_fully_received">
                      {{ item.received_quantity }}
                    </span>
                    <span *ngIf="item.received_quantity === null"
                      class="text-muted">—</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="detail-footer">
            <span class="text-muted" style="font-size:12px">
              Créé par {{ detailOrder.created_by_name }} ·
              {{ detailOrder.created_at | date:'dd/MM/yyyy HH:mm' }}
            </span>
            <span class="total-amount">
              Total : {{ detailOrder.total_amount | number:'1.2-2' }} TND
            </span>
          </div>
        </div>
      </div>

      <!-- Modal Nouvelle commande -->
      <div class="modal-overlay" *ngIf="showCreateModal"
        (click)="showCreateModal = false">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h2 class="modal-title">Nouvelle commande</h2>
            <button class="close-btn" (click)="showCreateModal = false">✕</button>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Fournisseur</label>
              <select class="form-input" [(ngModel)]="newOrder.supplier">
                <option value="">Sélectionner…</option>
                <option *ngFor="let s of suppliers" [value]="s.id">
                  {{ s.name }}
                </option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Entrepôt destination</label>
              <select class="form-input" [(ngModel)]="newOrder.warehouse">
                <option value="">Sélectionner…</option>
                <option *ngFor="let w of warehouses" [value]="w.id">
                  {{ w.name }}
                </option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Livraison prévue</label>
              <input class="form-input" type="date"
                [(ngModel)]="newOrder.expected_delivery"/>
            </div>
            <div class="form-group full">
              <label class="form-label">Note</label>
              <input class="form-input" type="text"
                [(ngModel)]="newOrder.note" placeholder="Optionnel"/>
            </div>
          </div>

          <div class="items-section">
            <div class="items-header">
              <span class="detail-section-label">Articles</span>
              <button class="btn-ghost" (click)="addItemRow()">+ Ajouter</button>
            </div>
            <div class="item-row"
              *ngFor="let item of newOrder.items; let i = index">
              <select class="form-input item-product"
                [(ngModel)]="item.product"
                (ngModelChange)="onProductChange(item)">
                <option value="">Produit…</option>
                <option *ngFor="let p of allProducts" [value]="p.id">
                  {{ p.sku }} — {{ p.name }}
                </option>
              </select>
              <input class="form-input item-qty" type="number" min="1"
                placeholder="Qté" [(ngModel)]="item.quantity"/>
              <input class="form-input item-price" type="number"
                min="0" step="0.01"
                placeholder="Prix unit." [(ngModel)]="item.unit_price"/>
              <span class="item-total mono">
                {{ (item.quantity * item.unit_price) | number:'1.2-2' }}
              </span>
              <button class="remove-btn" (click)="removeItemRow(i)">✕</button>
            </div>
          </div>

          <div class="modal-footer">
            <button class="btn-ghost" (click)="showCreateModal = false">
              Annuler
            </button>
            <button class="btn-primary"
              [disabled]="!canCreate()"
              (click)="createOrder()">
              Créer la commande
            </button>
          </div>
        </div>
      </div>

      <!-- Modal Génération auto -->
      <div class="modal-overlay" *ngIf="showAutoModal"
        (click)="showAutoModal = false">
        <div class="modal-box modal-sm" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h2 class="modal-title">Génération automatique</h2>
            <button class="close-btn" (click)="showAutoModal = false">✕</button>
          </div>
          <p class="modal-desc">
            Scanne tous les stocks critiques et génère automatiquement
            des bons de commande en brouillon.
          </p>
          <div class="form-group">
            <label class="form-label">Fournisseur</label>
            <select class="form-input" [(ngModel)]="autoSupplierId">
              <option value="">Sélectionner…</option>
              <option *ngFor="let s of suppliers" [value]="s.id">
                {{ s.name }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">
              Entrepôt (optionnel — tous si vide)
            </label>
            <select class="form-input" [(ngModel)]="autoWarehouseId">
              <option value="">Tous les entrepôts</option>
              <option *ngFor="let w of warehouses" [value]="w.id">
                {{ w.name }}
              </option>
            </select>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="showAutoModal = false">
              Annuler
            </button>
            <button class="btn-primary"
              [disabled]="!autoSupplierId"
              (click)="autoGenerate()">
              Générer
            </button>
          </div>
        </div>
      </div>

      <!-- Modal Rejet -->
      <div class="modal-overlay" *ngIf="rejectOrder"
        (click)="rejectOrder = null">
        <div class="modal-box modal-sm" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h2 class="modal-title">Rejeter {{ rejectOrder.reference }}</h2>
            <button class="close-btn" (click)="rejectOrder = null">✕</button>
          </div>
          <div class="form-group">
            <label class="form-label">Motif du rejet</label>
            <input class="form-input" type="text"
              [(ngModel)]="rejectReason"
              placeholder="Raison obligatoire…"/>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="rejectOrder = null">
              Annuler
            </button>
            <button class="btn-danger"
              [disabled]="!rejectReason.trim()"
              (click)="confirmReject()">
              Confirmer le rejet
            </button>
          </div>
        </div>
      </div>

      <!-- Modal Réception -->
      <div class="modal-overlay" *ngIf="receiveOrder"
        (click)="receiveOrder = null">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h2 class="modal-title">
              Réception {{ receiveOrder.reference }}
            </h2>
            <button class="close-btn" (click)="receiveOrder = null">✕</button>
          </div>
          <p class="modal-desc">
            Saisir les quantités effectivement reçues.
          </p>
          <div class="receive-items">
            <div class="receive-row"
              *ngFor="let item of receiveItems">
              <div class="receive-info">
                <span class="mono text-teal" style="font-size:11px">
                  {{ item.sku }}
                </span>
                <span>{{ item.name }}</span>
              </div>
              <div class="receive-right">
                <span class="text-muted" style="font-size:11px">
                  Commandé : {{ item.ordered }}
                </span>
                <input class="form-input" type="number"
                  min="0" [max]="item.ordered"
                  [(ngModel)]="item.received"
                  style="width:80px; padding:6px 10px;"/>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="receiveOrder = null">
              Annuler
            </button>
            <button class="btn-primary" (click)="confirmReceive()">
              Confirmer la réception
            </button>
          </div>
        </div>
      </div>

    </div>
  `,
    styles: [`
    .orders-page {
      padding: 28px 32px;
      display: flex; flex-direction: column; gap: 20px;
      max-width: 1400px;
    }
    .page-header {
      display: flex; align-items: flex-start;
      justify-content: space-between; gap: 16px;
    }
    .page-title { font-size: 22px; font-weight: 600; color: var(--text-primary); }
    .page-sub   { font-size: 12px; color: var(--text-muted); margin-top: 3px; }
    .header-actions { display: flex; gap: 10px; }

    .btn-secondary {
      background: var(--bg-card-2); border: 1px solid var(--border-light);
      color: var(--text-secondary); border-radius: var(--radius-md);
      padding: 8px 16px; font-size: 13px; font-family: var(--font-sans);
      cursor: pointer; transition: all 0.15s;
    }
    .btn-secondary:hover { color: var(--text-primary); border-color: var(--teal); }
    .btn-ghost {
      background: none; border: 1px solid var(--border);
      color: var(--text-secondary); border-radius: var(--radius-md);
      padding: 8px 16px; font-size: 13px; font-family: var(--font-sans);
      cursor: pointer; transition: all 0.15s;
    }
    .btn-ghost:hover { color: var(--text-primary); }
    .btn-danger {
      background: var(--red); color: #fff; border: none;
      border-radius: var(--radius-md); padding: 10px 20px;
      font-size: 14px; font-weight: 600; cursor: pointer;
      font-family: var(--font-sans); transition: opacity 0.15s;
    }
    .btn-danger:disabled { opacity: 0.4; cursor: not-allowed; }

    .stats-row { display: flex; gap: 10px; flex-wrap: wrap; }
    .stat-card {
      background: var(--bg-card); border: 1px solid var(--border);
      border-radius: var(--radius-md); padding: 12px 16px;
      display: flex; flex-direction: column; gap: 3px;
      cursor: pointer; transition: border-color 0.15s; flex: 1; min-width: 90px;
    }
    .stat-card:hover { border-color: var(--border-light); }
    .stat-card.active { border-color: rgba(0,212,170,0.4); background: var(--teal-dim); }
    .stat-card.wide   { flex: 2; }
    .stat-val   { font-size: 22px; font-weight: 600; font-family: var(--font-mono); color: var(--text-primary); }
    .stat-unit  { font-size: 11px; color: var(--text-muted); }
    .stat-label { font-size: 11px; color: var(--text-muted); }

    .filters-bar {
      display: flex; align-items: center; gap: 12px;
      padding: 12px 18px; flex-wrap: wrap;
    }
    .search-input { max-width: 240px; padding: 7px 12px; }
    .filter-pills { display: flex; gap: 6px; flex-wrap: wrap; flex: 1; }
    .filter-pill {
      display: flex; align-items: center; gap: 5px;
      padding: 5px 12px; border-radius: 20px;
      background: var(--bg-card-2); border: 1px solid var(--border);
      color: var(--text-secondary); font-size: 12px; cursor: pointer;
      transition: all 0.15s;
    }
    .filter-pill:hover  { color: var(--text-primary); }
    .filter-pill.active { background: var(--teal-dim); border-color: rgba(0,212,170,0.3); color: var(--teal); }
    .pill-dot { width: 6px; height: 6px; border-radius: 50%; }
    .dot-all      { background: var(--text-muted); }
    .dot-draft    { background: var(--text-muted); }
    .dot-pending  { background: var(--blue); }
    .dot-approved { background: var(--teal); }
    .dot-sent     { background: var(--purple); }
    .dot-received { background: #22c55e; }
    .dot-rejected { background: var(--red); }

    .live-badge {
      display: flex; align-items: center; gap: 5px;
      padding: 4px 10px; border-radius: 20px;
      border: 1px solid var(--border); font-size: 11px;
      color: var(--text-muted); background: var(--bg-card-2);
    }
    .live-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--text-muted); }
    .live-badge.on { border-color: rgba(0,212,170,0.3); color: var(--teal); }
    .live-badge.on .live-dot { background: var(--teal); animation: pulse-ws 2s ease-in-out infinite; }
    @keyframes pulse-ws {
      0%,100% { box-shadow: 0 0 4px var(--teal-glow); }
      50%     { box-shadow: 0 0 10px var(--teal-glow); }
    }

    .table-card   { padding: 0; overflow: hidden; }
    .text-center  { text-align: center; }
    .ref-cell     { color: var(--teal); font-size: 12px; }
    .wh-tag {
      font-size: 11px; background: var(--bg-hover);
      border-radius: 4px; padding: 2px 7px; color: var(--text-secondary);
    }
    .source-badge {
      font-size: 10px; padding: 2px 7px; border-radius: 4px; font-weight: 500;
    }
    .src-automatic { background: rgba(167,139,250,0.12); color: var(--purple); }
    .src-manual    { background: var(--bg-hover); color: var(--text-muted); }

    .row-new td { animation: flash-new 0.8s ease; }
    @keyframes flash-new { 0%{background:var(--teal-dim)} 100%{background:transparent} }

    .badge-draft    { background:rgba(100,100,120,0.15); color:var(--text-muted);   border:1px solid var(--border); }
    .badge-pending  { background:var(--blue-dim);        color:var(--blue);         border:1px solid rgba(96,165,250,0.2); }
    .badge-approved { background:var(--teal-dim);        color:var(--teal);         border:1px solid rgba(0,212,170,0.2); }
    .badge-sent     { background:rgba(167,139,250,0.12); color:var(--purple);       border:1px solid rgba(167,139,250,0.2); }
    .badge-received { background:rgba(34,197,94,0.12);   color:#22c55e;             border:1px solid rgba(34,197,94,0.2); }
    .badge-rejected { background:var(--red-dim);         color:var(--red);          border:1px solid rgba(244,63,94,0.2); }

    .action-btns { display: flex; gap: 4px; }
    .act-btn {
      width: 26px; height: 26px; border: 1px solid var(--border);
      border-radius: 6px; background: var(--bg-card-2);
      color: var(--text-secondary); font-size: 11px; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.15s;
    }
    .act-btn:hover     { border-color: var(--border-light); color: var(--text-primary); }
    .act-submit:hover  { border-color: var(--blue);   color: var(--blue); }
    .act-approve:hover { border-color: var(--teal);   color: var(--teal); }
    .act-reject:hover  { border-color: var(--red);    color: var(--red); }
    .act-send:hover    { border-color: var(--purple);  color: var(--purple); }
    .act-receive:hover { border-color: #22c55e;        color: #22c55e; }

    .pagination {
      display: flex; align-items: center; justify-content: center; gap: 12px;
      padding: 14px; border-top: 1px solid var(--border);
    }
    .page-btn {
      background: var(--bg-card-2); border: 1px solid var(--border);
      color: var(--text-secondary); padding: 6px 14px;
      border-radius: var(--radius-md); cursor: pointer; font-size: 13px;
      transition: all 0.15s;
    }
    .page-btn:hover:not(:disabled) { border-color: var(--teal); color: var(--teal); }
    .page-btn:disabled { opacity: 0.3; cursor: not-allowed; }
    .page-info   { font-size: 13px; color: var(--text-secondary); min-width: 60px; text-align: center; }
    .table-empty { padding: 40px; text-align: center; color: var(--text-muted); font-size: 13px; }

    .modal-overlay {
      position: fixed; inset: 0; background: rgba(0,0,0,0.6);
      display: flex; align-items: center; justify-content: center;
      z-index: 1000; padding: 20px;
    }
    .modal-box {
      background: var(--bg-card); border: 1px solid var(--border-light);
      border-radius: var(--radius-xl); padding: 24px;
      width: 100%; max-width: 720px; max-height: 88vh; overflow-y: auto;
      display: flex; flex-direction: column; gap: 18px;
    }
    .modal-sm    { max-width: 440px; }
    .modal-header {
      display: flex; align-items: flex-start;
      justify-content: space-between; gap: 12px;
    }
    .modal-title { font-size: 17px; font-weight: 600; color: var(--text-primary); }
    .modal-sub   { font-size: 12px; color: var(--text-muted); margin-top: 3px; }
    .modal-desc  { font-size: 13px; color: var(--text-secondary); line-height: 1.6; }
    .close-btn {
      background: none; border: none; color: var(--text-muted);
      font-size: 13px; cursor: pointer; padding: 4px 8px;
      border-radius: 6px; transition: all 0.15s;
    }
    .close-btn:hover { background: var(--bg-hover); color: var(--text-primary); }
    .modal-footer {
      display: flex; justify-content: flex-end; gap: 10px;
      padding-top: 8px; border-top: 1px solid var(--border);
    }

    .form-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 14px;
    }
    .form-group      { display: flex; flex-direction: column; gap: 6px; }
    .form-group.full { grid-column: span 2; }
    .form-label { font-size: 12px; font-weight: 500; color: var(--text-secondary); }

    .items-section { display: flex; flex-direction: column; gap: 10px; }
    .items-header  { display: flex; justify-content: space-between; align-items: center; }
    .detail-section-label {
      font-size: 10px; font-weight: 500; text-transform: uppercase;
      letter-spacing: 0.1em; color: var(--text-muted);
    }
    .item-row     { display: flex; gap: 8px; align-items: center; }
    .item-product { flex: 3; }
    .item-qty     { flex: 1; }
    .item-price   { flex: 1; }
    .item-total   {
      flex: 1; text-align: right; font-size: 12px;
      color: var(--text-secondary); min-width: 70px;
    }
    .remove-btn {
      background: none; border: none; color: var(--text-muted);
      cursor: pointer; font-size: 12px; padding: 4px 6px;
      border-radius: 4px; transition: color 0.15s;
    }
    .remove-btn:hover { color: var(--red); }

    .timeline { display: flex; overflow-x: auto; padding-bottom: 4px; }
    .tl-step {
      display: flex; flex-direction: column; align-items: center;
      flex: 1; position: relative; min-width: 80px;
    }
    .tl-step:not(:last-child)::after {
      content: ''; position: absolute;
      top: 7px; left: 50%; width: 100%;
      height: 2px; background: var(--border); z-index: 0;
    }
    .tl-step.done::after { background: var(--teal); }
    .tl-dot {
      width: 14px; height: 14px; border-radius: 50%;
      border: 2px solid var(--border); background: var(--bg-card-2);
      position: relative; z-index: 1; transition: all 0.2s;
    }
    .tl-step.done .tl-dot    { border-color: var(--teal); background: var(--teal); }
    .tl-step.current .tl-dot { border-color: var(--blue); background: var(--blue); box-shadow: 0 0 8px rgba(96,165,250,0.5); }
    .tl-info  { display: flex; flex-direction: column; align-items: center; margin-top: 6px; gap: 2px; }
    .tl-label { font-size: 10px; color: var(--text-muted); text-align: center; }
    .tl-date  { font-size: 9px; color: var(--text-muted); font-family: var(--font-mono); }
    .tl-step.done .tl-label    { color: var(--teal); }
    .tl-step.current .tl-label { color: var(--blue); }

    .detail-items { display: flex; flex-direction: column; gap: 8px; }
    .detail-footer {
      display: flex; justify-content: space-between; align-items: center;
      padding-top: 12px; border-top: 1px solid var(--border);
    }
    .total-amount { font-size: 15px; font-weight: 600; color: var(--teal); font-family: var(--font-mono); }

    .receive-items { display: flex; flex-direction: column; gap: 8px; }
    .receive-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 12px; background: var(--bg-card-2);
      border: 1px solid var(--border); border-radius: var(--radius-md);
    }
    .receive-info  { display: flex; flex-direction: column; gap: 2px; }
    .receive-right { display: flex; align-items: center; gap: 10px; }
  `]
})
export class OrdersComponent implements OnInit, OnDestroy {

    orders: PurchaseOrder[] = [];
    filtered: PurchaseOrder[] = [];
    paginated: PurchaseOrder[] = [];
    stats: OrderStats | null = null;
    suppliers: Supplier[] = [];
    warehouses: any[] = [];
    allProducts: any[] = [];

    search = '';
    activeFilter = 'all';
    page = 1;
    pageSize = 12;
    totalPages = 1;
    wsConnected = false;
    newOrderId: number | null = null;

    detailOrder: PurchaseOrder | null = null;
    showCreateModal = false;
    showAutoModal = false;
    rejectOrder: PurchaseOrder | null = null;
    rejectReason = '';
    receiveOrder: PurchaseOrder | null = null;
    receiveItems: {
        order_item_id: number;
        sku: string;
        name: string;
        ordered: number;
        received: number;
    }[] = [];
    autoSupplierId: number | null = null;
    autoWarehouseId: number | null = null;

    newOrder = {
        supplier: '' as any,
        warehouse: '' as any,
        expected_delivery: '',
        note: '',
        items: [{ product: '' as any, quantity: 1, unit_price: 0 }],
    };

    statusFilters = [
        { value: 'all',      label: 'Toutes'    },
        { value: 'draft',    label: 'Brouillon' },
        { value: 'pending',  label: 'En attente'},
        { value: 'approved', label: 'Approuvé'  },
        { value: 'sent',     label: 'Envoyé'    },
        { value: 'received', label: 'Reçu'      },
        { value: 'rejected', label: 'Rejeté'    },
    ];

    statCards: {
        key: keyof OrderStats;
        status: string;
        label: string;
        color: string;
    }[] = [
        { key: 'draft',    status: 'draft',    label: 'Brouillons', color: 'text-muted' },
        { key: 'pending',  status: 'pending',  label: 'En attente', color: 'text-teal'  },
        { key: 'approved', status: 'approved', label: 'Approuvés',  color: 'text-teal'  },
        { key: 'sent',     status: 'sent',     label: 'Envoyés',    color: ''           },
        { key: 'received', status: 'received', label: 'Reçus',      color: 'text-teal'  },
        { key: 'rejected', status: 'rejected', label: 'Rejetés',    color: 'text-red'   },
    ];
    private subs = new Subscription();

    constructor(
        private orderSvc: OrderService,
        private warehouseSvc: WarehouseService,
        private auth: AuthService,
    ) {}

    ngOnInit(): void {
        this.load();
        this.loadSuppliers();
        this.loadWarehouses();
        this.connectWs();
    }

    ngOnDestroy(): void {
        this.subs.unsubscribe();
        this.orderSvc.disconnectWebSocket();
    }

    load(): void {
        this.orderSvc.getOrders().subscribe(res => {
            this.orders = res.results;
            this.applyFilter();
        });
        this.orderSvc.getStats().subscribe(s => this.stats = s);
    }

    loadSuppliers(): void {
        this.orderSvc.getSuppliers().subscribe(res => this.suppliers = res.results);
    }

    loadWarehouses(): void {
        this.warehouseSvc.getMapOverview().subscribe(ws => this.warehouses = ws);
    }

    connectWs(): void {
        const token = this.auth.getToken();
        if (!token) return;
        this.orderSvc.connectWebSocket(token);
        this.wsConnected = true;
        this.subs.add(
            this.orderSvc.getWsEvents().subscribe(msg => {
                if (msg.type === 'order_update' && msg.data) {
                    this.newOrderId = msg.data.order_id;
                    setTimeout(() => this.newOrderId = null, 1000);
                    this.load();
                }
            })
        );
    }

    applyFilter(): void {
        let data = [...this.orders];
        if (this.activeFilter !== 'all') {
            data = data.filter(o => o.status === this.activeFilter);
        }
        if (this.search.trim()) {
            const q = this.search.toLowerCase();
            data = data.filter(o =>
                o.reference.toLowerCase().includes(q) ||
                o.supplier_name.toLowerCase().includes(q)
            );
        }
        this.filtered = data;
        this.page = 1;
        this.paginate();
    }

    paginate(): void {
        this.totalPages = Math.max(1, Math.ceil(this.filtered.length / this.pageSize));
        const start = (this.page - 1) * this.pageSize;
        this.paginated = this.filtered.slice(start, start + this.pageSize);
    }

    setFilter(v: string): void {
        this.activeFilter = v;
        this.applyFilter();
    }

    doAction(order: PurchaseOrder, action: string): void {
        const obs =
            action === 'submit'    ? this.orderSvc.submit(order.id)
                : action === 'approve'   ? this.orderSvc.approve(order.id)
                    : action === 'mark_sent' ? this.orderSvc.markSent(order.id)
                        : null;
        obs?.subscribe(() => this.load());
    }

    openRejectModal(order: PurchaseOrder): void {
        this.rejectOrder = order;
        this.rejectReason = '';
    }

    confirmReject(): void {
        if (!this.rejectOrder) return;
        this.orderSvc.reject(this.rejectOrder.id, this.rejectReason)
            .subscribe(() => { this.rejectOrder = null; this.load(); });
    }

    openReceiveModal(order: PurchaseOrder): void {
        this.receiveOrder = order;
        this.receiveItems = order.items.map(i => ({
            order_item_id: i.id,
            sku: i.product_sku,
            name: i.product_name,
            ordered: i.quantity,
            received: i.quantity,
        }));
    }

    confirmReceive(): void {
        if (!this.receiveOrder) return;
        const items = this.receiveItems.map(i => ({
            order_item_id: i.order_item_id,
            received_qty: i.received,
        }));
        this.orderSvc.receive(this.receiveOrder.id, items)
            .subscribe(() => { this.receiveOrder = null; this.load(); });
    }

    openDetail(order: PurchaseOrder): void {
        this.orderSvc.getOrder(order.id).subscribe(o => this.detailOrder = o);
    }

    addItemRow(): void {
        this.newOrder.items.push({ product: '', quantity: 1, unit_price: 0 });
    }

    removeItemRow(i: number): void {
        this.newOrder.items.splice(i, 1);
    }

    onProductChange(item: any): void {
        const found = this.allProducts.find(p => p.id === +item.product);
        if (found) item.unit_price = found.unit_price;
    }

    canCreate(): boolean {
        return !!this.newOrder.supplier &&
            !!this.newOrder.warehouse &&
            this.newOrder.items.length > 0 &&
            this.newOrder.items.every(
                i => i.product && i.quantity > 0 && i.unit_price > 0
            );
    }

    createOrder(): void {
        const payload = {
            supplier:          +this.newOrder.supplier,
            warehouse:         +this.newOrder.warehouse,
            source:            'manual',
            expected_delivery: this.newOrder.expected_delivery || undefined,
            note:              this.newOrder.note,
            items: this.newOrder.items.map(i => ({
                product:    +i.product,
                quantity:   i.quantity,
                unit_price: i.unit_price,
            })),
        };
        this.orderSvc.createOrder(payload).subscribe(() => {
            this.showCreateModal = false;
            this.newOrder = {
                supplier: '', warehouse: '', expected_delivery: '', note: '',
                items: [{ product: '', quantity: 1, unit_price: 0 }],
            };
            this.load();
        });
    }

    autoGenerate(): void {
        if (!this.autoSupplierId) return;
        this.orderSvc.autoGenerate(
            this.autoSupplierId,
            this.autoWarehouseId ?? undefined
        ).subscribe(() => {
            this.showAutoModal = false;
            this.autoSupplierId = null;
            this.autoWarehouseId = null;
            this.load();
        });
    }

    statusClass(s: OrderStatus): string {
        return `badge badge-${s}`;
    }

    timelineSteps(order: PurchaseOrder) {
        const steps = [
            { label: 'Brouillon',  status: 'draft',    date: order.created_at   },
            { label: 'En attente', status: 'pending',   date: order.submitted_at },
            { label: 'Approuvé',   status: 'approved',  date: order.approved_at  },
            { label: 'Envoyé',     status: 'sent',      date: order.sent_at      },
            { label: 'Reçu',       status: 'received',  date: order.received_at  },
        ];
        const idx = steps.findIndex(s => s.status === order.status);
        return steps.map((s, i) => ({
            ...s,
            done:    i < idx,
            current: i === idx,
        }));
    }

    trackById(_: number, o: PurchaseOrder): number { return o.id; }
}