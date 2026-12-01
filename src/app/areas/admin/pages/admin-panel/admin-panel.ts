import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LogoutButton } from '../../../../shared/ui/logout-button/logout-button';
import { RouterLink } from '@angular/router';

@Component({
  imports: [LogoutButton, RouterLink],
  selector: 'app-admin-panel',
  styleUrl: './admin-panel.css',
  templateUrl: './admin-panel.html',
})
export class AdminPanel {}
