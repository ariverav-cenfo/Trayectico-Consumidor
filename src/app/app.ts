
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PwaStatus } from './shared/ui/pwa-status/pwa-status';

@Component({
  imports: [RouterOutlet, PwaStatus],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App { }
