import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-page">

      <!-- Grille de fond décorative -->
      <div class="grid-bg"></div>

      <!-- Orbe lumineux -->
      <div class="orb"></div>

      <div class="login-container">

        <!-- Logo / titre -->
        <div class="login-header">
          <div class="logo-mark">
            <span class="logo-icon">⬡</span>
          </div>
          <h1 class="login-title">Supply Chain<br><span class="title-accent">Intelligence</span></h1>
          <p class="login-subtitle">Plateforme de gestion logistique temps réel</p>
        </div>

        <!-- Formulaire -->
        <div class="login-card">
          <div class="card-inner">

            <div class="form-group">
              <label class="form-label">Identifiant</label>
              <input
                class="form-input"
                type="text"
                placeholder="admin"
                [(ngModel)]="username"
                (keydown.enter)="login()"
                [disabled]="loading"
                autocomplete="username"
              />
            </div>

            <div class="form-group">
              <label class="form-label">Mot de passe</label>
              <input
                class="form-input"
                type="password"
                placeholder="••••••••"
                [(ngModel)]="password"
                (keydown.enter)="login()"
                [disabled]="loading"
                autocomplete="current-password"
              />
            </div>

            <!-- Erreur -->
            <div class="error-msg" *ngIf="errorMsg">
              <span class="error-icon">!</span> {{ errorMsg }}
            </div>

            <!-- Submit -->
            <button
              class="btn-primary login-btn"
              (click)="login()"
              [disabled]="loading || !username || !password"
            >
              <span *ngIf="!loading">Se connecter</span>
              <span *ngIf="loading" class="loading-dots">
                <span></span><span></span><span></span>
              </span>
            </button>

            <!-- Hint démo -->
            <p class="demo-hint">
              Démo&nbsp;&nbsp;·&nbsp;&nbsp;
              <span class="mono hint-cred" (click)="fillDemo()">admin / admin123</span>
            </p>

          </div>
        </div>

        <!-- Footer -->
        <p class="login-footer">
          Supply Chain Management · UC1 — Suivi Temps Réel
        </p>

      </div>
    </div>
  `,
  styles: [`
    .login-page {
      min-height: 100vh;
      display: flex; align-items: center; justify-content: center;
      background: var(--bg-page);
      overflow: hidden; position: relative;
    }

    /* Grille de fond */
    .grid-bg {
      position: absolute; inset: 0; pointer-events: none;
      background-image:
        linear-gradient(rgba(0,212,170,0.03) 1px, transparent 1px),
        linear-gradient(90deg, rgba(0,212,170,0.03) 1px, transparent 1px);
      background-size: 48px 48px;
      mask-image: radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent 100%);
    }

    /* Orbe */
    .orb {
      position: absolute;
      width: 600px; height: 600px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(0,212,170,0.06) 0%, transparent 70%);
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none;
    }

    .login-container {
      position: relative; z-index: 1;
      display: flex; flex-direction: column; align-items: center;
      gap: 28px; width: 100%; max-width: 400px; padding: 0 20px;
    }

    /* Header */
    .login-header { text-align: center; }
    .logo-mark {
      width: 52px; height: 52px; border-radius: 14px;
      background: var(--teal-dim);
      border: 1px solid rgba(0,212,170,0.25);
      display: flex; align-items: center; justify-content: center;
      margin: 0 auto 16px;
    }
    .logo-icon { font-size: 24px; color: var(--teal); line-height: 1; }
    .login-title {
      font-size: 26px; font-weight: 600; line-height: 1.2;
      color: var(--text-primary); margin-bottom: 8px;
    }
    .title-accent { color: var(--teal); }
    .login-subtitle { font-size: 13px; color: var(--text-muted); }

    /* Card */
    .login-card {
      width: 100%;
      background: var(--bg-card);
      border: 1px solid var(--border-light);
      border-radius: var(--radius-xl);
      padding: 2px;
    }
    .card-inner {
      background: var(--bg-card-2);
      border-radius: calc(var(--radius-xl) - 2px);
      padding: 28px 24px;
      display: flex; flex-direction: column; gap: 18px;
    }

    .form-group { display: flex; flex-direction: column; gap: 6px; }
    .form-label {
      font-size: 12px; font-weight: 500;
      color: var(--text-secondary); letter-spacing: 0.04em;
    }

    /* Error */
    .error-msg {
      display: flex; align-items: center; gap: 8px;
      background: var(--red-dim); border: 1px solid rgba(244,63,94,0.2);
      border-radius: var(--radius-md); padding: 10px 12px;
      font-size: 13px; color: var(--red);
    }
    .error-icon {
      width: 16px; height: 16px; border-radius: 50%;
      background: var(--red); color: #fff;
      display: flex; align-items: center; justify-content: center;
      font-size: 10px; font-weight: 700; flex-shrink: 0;
    }

    /* Bouton */
    .login-btn { width: 100%; padding: 12px; font-size: 14px; }

    /* Loading dots */
    .loading-dots {
      display: inline-flex; gap: 5px; align-items: center; height: 20px;
    }
    .loading-dots span {
      width: 5px; height: 5px; border-radius: 50%; background: #0d0f14;
      animation: bounce 0.9s ease-in-out infinite;
    }
    .loading-dots span:nth-child(2) { animation-delay: 0.15s; }
    .loading-dots span:nth-child(3) { animation-delay: 0.3s; }
    @keyframes bounce {
      0%, 80%, 100% { transform: translateY(0); }
      40%           { transform: translateY(-5px); }
    }

    /* Demo hint */
    .demo-hint {
      text-align: center; font-size: 12px; color: var(--text-muted);
    }
    .hint-cred {
      color: var(--teal); cursor: pointer; font-size: 11px;
      border-bottom: 1px dashed rgba(0,212,170,0.3);
      padding-bottom: 1px;
    }
    .hint-cred:hover { color: #fff; }

    /* Footer */
    .login-footer { font-size: 11px; color: var(--text-muted); text-align: center; }
  `]
})
export class LoginComponent {
  username = '';
  password = '';
  loading = false;
  errorMsg = '';

  constructor(private auth: AuthService, private router: Router) {}

  fillDemo(): void {
    this.username = 'admin';
    this.password = 'admin123';
  }

  login(): void {
    if (!this.username || !this.password || this.loading) return;
    this.loading = true;
    this.errorMsg = '';

    this.auth.login(this.username, this.password).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: () => {
        this.errorMsg = 'Identifiants incorrects. Réessaie.';
        this.loading = false;
      }
    });
  }
}
