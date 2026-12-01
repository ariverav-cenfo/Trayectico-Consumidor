import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { SesionService } from '../../../services/sesion.service';

@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-navigation-bar',
  styleUrl: './navigation-bar.css',
  templateUrl: './navigation-bar.html',
})
export class NavigationBar {
  protected readonly sesion = inject(SesionService);
}
