import {Component, inject} from '@angular/core';
import {Location} from '@angular/common';
import {RouterOutlet} from '@angular/router';
import {TranslateService} from '@ngx-translate/core';
import {NavbarComponent} from './components/navbar/navbar.component';
import {ConfirmationModalComponent} from './components/confirmation-modal/confirmation-modal.component';
import {ToastComponent} from './components/toast/toast.component';
import {APP_ROUTES} from './core/constants/routes';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavbarComponent, ConfirmationModalComponent, ToastComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  title = 'Flag Training Planner';

  /** The admin preview frame shows only the play or drill itself. */
  readonly isPreview = inject(Location).path().startsWith(APP_ROUTES.ADMIN.PREVIEW);

  constructor(private translate: TranslateService) {
    // Set default language
    translate.setDefaultLang('uk');
    // Use default language
    translate.use('uk');
  }
}
