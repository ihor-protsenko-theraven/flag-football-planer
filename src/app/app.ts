import {Component, inject} from '@angular/core';
import {Location} from '@angular/common';
import {RouterOutlet} from '@angular/router';
import {BottomNavComponent} from './components/bottom-nav/bottom-nav.component';
import {NavbarComponent} from './components/navbar/navbar.component';
import {ConfirmationModalComponent} from './components/confirmation-modal/confirmation-modal.component';
import {ToastComponent} from './components/toast/toast.component';
import {APP_ROUTES} from './core/constants/routes';
import {LanguageService} from './services/language.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavbarComponent, BottomNavComponent, ConfirmationModalComponent, ToastComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  /** The admin preview frame shows only the play or drill itself. */
  readonly isPreview = inject(Location).path().startsWith(APP_ROUTES.ADMIN.PREVIEW);

  constructor() {
    inject(LanguageService);  // Loads the texts
  }
}
