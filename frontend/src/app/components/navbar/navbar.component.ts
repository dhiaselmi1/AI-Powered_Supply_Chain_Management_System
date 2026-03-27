import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  badge?: number;
}

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <aside class="sidebar">

      <!-- Logo -->
      <div class="sidebar-brand">
        <div class="brand-icon">⬡</div>
        <div class="brand-text">
          <span class="brand-name">SCM</span>
          <span class="brand-sub">Supply Chain</span>
        </div>
      </div>

      <!-- Navigation -->
      <nav class="sidebar-nav">
        <span class="nav-section-label">Navigation</span>
        <a
          *ngFor="let item of navItems"
          [routerLink]="item.route"
          class="nav-item"
          [class.active]="currentRoute === item.route"
        >
          <span class="nav-icon">{{ item.icon }}</span>
          <span class="nav-label">{{ item.label }}</span>
          <span class="nav-badge" *ngIf="item.badge">{{ item.badge }}</span>
        </a>
      </nav>

      <!-- Spacer -->
      <div class="sidebar-spacer"></div>

      <!-- Status indicator -->
      <div class="ws-status" [class.connected]="wsConnected">
        <span class="ws-dot"></span>
        <span class="ws-label">{{ wsConnected ? 'Temps réel actif' : 'Reconnexion…' }}</span>
      </div>

      <!-- Logout -->
      <div class="sidebar-footer">
        <div class="user-row">
          <div class="user-avatar">A</div>
          <div class="user-info">
            <span class="user-name">Admin</span>
            <span class="user-role">Administrateur</span>
          </div>
          <button class="logout-btn" (click)="logout()" title="Déconnexion">⏻</button>
        </div>
      </div>

    </aside>
  `,
  styles: [`
    .sidebar {
      width: 220px; flex-shrink: 0;
      height: 100vh; position: sticky; top: 0;
      background: var(--bg-card);
      border-right: 1px solid var(--border);
      display: flex; flex-direction: column;
      padding: 20px 12px;
      overflow-y: auto;
    }

    /* Brand */
    .sidebar-brand {
      display: flex; align-items: center; gap: 10px;
      padding: 4px 8px 20px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 20px;
    }
    .brand-icon {
      font-size: 22px; color: var(--teal); line-height: 1;
      filter: drop-shadow(0 0 8px var(--teal-glow));
    }
    .brand-text { display: flex; flex-direction: column; }
    .brand-name { font-size: 15px; font-weight: 600; color: var(--text-primary); line-height: 1.2; }
    .brand-sub  { font-size: 10px; color: var(--text-muted); letter-spacing: 0.06em; }

    /* Nav */
    .nav-section-label {
      font-size: 10px; font-weight: 500; text-transform: uppercase;
      letter-spacing: 0.1em; color: var(--text-muted);
      padding: 0 10px; margin-bottom: 6px; display: block;
    }
    .sidebar-nav { display: flex; flex-direction: column; gap: 2px; }

    .nav-item {
      display: flex; align-items: center; gap: 10px;
      padding: 9px 10px; border-radius: var(--radius-md);
      text-decoration: none; color: var(--text-secondary);
      font-size: 13px; font-weight: 400;
      transition: background 0.15s, color 0.15s;
      position: relative;
    }
    .nav-item:hover { background: var(--bg-hover); color: var(--text-primary); }
    .nav-item.active {
      background: var(--teal-dim);
      color: var(--teal);
    }
    .nav-item.active .nav-icon { filter: drop-shadow(0 0 4px var(--teal-glow)); }

    .nav-icon  { font-size: 15px; width: 20px; text-align: center; flex-shrink: 0; }
    .nav-label { flex: 1; }
    .nav-badge {
      background: var(--red); color: #fff;
      font-size: 10px; font-weight: 600;
      padding: 1px 6px; border-radius: 10px;
      min-width: 18px; text-align: center;
    }

    .sidebar-spacer { flex: 1; }

    /* WS status */
    .ws-status {
      display: flex; align-items: center; gap: 7px;
      padding: 8px 10px; border-radius: var(--radius-md);
      background: var(--bg-card-2);
      border: 1px solid var(--border);
      margin-bottom: 12px;
    }
    .ws-dot {
      width: 6px; height: 6px; border-radius: 50%;
      background: var(--text-muted); flex-shrink: 0;
      transition: background 0.3s;
    }
    .ws-status.connected .ws-dot {
      background: var(--teal);
      box-shadow: 0 0 6px var(--teal-glow);
      animation: pulse-ws 2s ease-in-out infinite;
    }
    @keyframes pulse-ws {
      0%, 100% { box-shadow: 0 0 4px var(--teal-glow); }
      50%       { box-shadow: 0 0 10px var(--teal-glow); }
    }
    .ws-label { font-size: 11px; color: var(--text-muted); }
    .ws-status.connected .ws-label { color: var(--teal); }

    /* Footer */
    .sidebar-footer {
      border-top: 1px solid var(--border);
      padding-top: 14px;
    }
    .user-row {
      display: flex; align-items: center; gap: 9px;
      padding: 6px 6px;
    }
    .user-avatar {
      width: 30px; height: 30px; border-radius: 8px;
      background: var(--teal-dim); border: 1px solid rgba(0,212,170,0.2);
      color: var(--teal); font-size: 13px; font-weight: 600;
      display: flex; align-items: center; justify-content: center;
      flex-shrink: 0;
    }
    .user-info { flex: 1; display: flex; flex-direction: column; }
    .user-name { font-size: 12px; font-weight: 500; color: var(--text-primary); line-height: 1.2; }
    .user-role { font-size: 10px; color: var(--text-muted); }
    .logout-btn {
      background: none; border: none; color: var(--text-muted);
      font-size: 14px; cursor: pointer; padding: 4px;
      border-radius: 6px; transition: color 0.15s, background 0.15s;
    }
    .logout-btn:hover { color: var(--red); background: var(--red-dim); }
  `]
})
export class NavbarComponent implements OnInit {
  currentRoute = '';
  wsConnected = true;

  navItems: NavItem[] = [
    { label: 'Dashboard',  icon: '▦', route: '/dashboard' },
    { label: 'Stocks',     icon: '▤', route: '/stocks' },
    { label: 'Commandes',  icon: '◫', route: '/orders', badge: 3 },
    { label: 'Entrepôts',  icon: '⊟', route: '/warehouses' },
    { label: 'Fournisseurs', icon: '◈', route: '/suppliers' },
    { label: 'Analytique', icon: '▨', route: '/analytics' },
  ];

  constructor(private auth: AuthService, private router: Router) {}

  ngOnInit(): void {
    this.currentRoute = this.router.url;
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe((e: any) => this.currentRoute = e.urlAfterRedirects);
  }

  logout(): void { this.auth.logout(); }
}
