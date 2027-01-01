import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SECTIONS } from '../../../core/constants/sections';
import { APP_ROUTES } from '../../../core/constants/routes';
import { DrillService } from '../../../services/drill/drill.service';
import { PlaysService } from '../../../services/plays/plays.service';

const icon = (route: string) => SECTIONS.find(section => section.route === route)?.icon;

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './admin-dashboard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminDashboardComponent {
  protected readonly cards = [
    { key: 'DRILLS', route: APP_ROUTES.ADMIN.DRILL_NEW, params: {}, icon: icon(APP_ROUTES.DRILLS), state: inject(DrillService).state },
    { key: 'PLAYS', route: APP_ROUTES.ADMIN.PLAYS_NEW, params: {}, icon: icon(APP_ROUTES.PLAYS), state: inject(PlaysService).state },
    { key: 'TRAININGS', route: APP_ROUTES.TRAININGS, params: { tab: 'base' }, icon: icon(APP_ROUTES.TRAININGS), state: null },
    { key: 'PLAYBOOKS', route: APP_ROUTES.PLAYBOOKS, params: { tab: 'base' }, icon: icon(APP_ROUTES.PLAYBOOKS), state: null }
  ];
}
