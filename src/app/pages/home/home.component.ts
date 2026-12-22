import {
  Component,
  OnInit,
  OnDestroy,
  HostListener,
  DestroyRef,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { combineLatest, startWith } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import {
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Title } from '@angular/platform-browser';
import { RecetasService } from '../../shared/services/recetas.service';
import {
  PreparacionesService,
  Preparacion,
} from '../../shared/services/preparaciones.service';
import { TrucosService, Truco } from '../../shared/services/trucos.service';
import { Receta } from '../../shared/models/receta.model';
import { CardComponent } from '../../shared/components/card/card.component';
import { ModalComponent } from '../../shared/components/modal/modal.component';
import { SALSAS, Salsa } from './home.salsas';
import { SALSA_COLORES } from '../../shared/models/salsa-colores';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatDialogModule,
    MatTooltipModule,
    CardComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent implements OnInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef);
  private readonly snackBar = inject(MatSnackBar);
  private modalActivo?: { valor: string; ref: MatDialogRef<ModalComponent> };
  destacadas: Receta[] = [];
  ultimas: Receta[] = [];
  postresDestacados: Receta[] = [];
  postres: Receta[] = [];
  sugerenciaAleatoria: Receta | null = null;
  // recetaAleatoria: Receta | null = null;
  todasLasRecetas: Receta[] = [];

  trucos: Truco[] = [];
  salsas = SALSAS;
  preparaciones: Preparacion[] = [];

  readonly LIMITE_MOBILE = 4;
  isMobile = false;
  isDesktop = false;
  limitPreparaciones = 4;
  limitTrucos = 4;

  get preparacionesVisibles(): Preparacion[] {
    if (this.isMobile && !this.mostrarTodasPreparaciones) {
      return this.preparaciones.slice(0, this.limitPreparaciones);
    }
    return this.preparaciones;
  }

  get trucosVisibles(): Truco[] {
    if (this.isMobile && !this.mostrarTodosTrucos) {
      return this.trucos.slice(0, this.limitTrucos);
    }
    return this.trucos;
  }

  get hayMasPreparaciones(): boolean {
    return this.isMobile && this.limitPreparaciones < this.preparaciones.length;
  }

  get hayMasTrucos(): boolean {
    return this.isMobile && this.limitTrucos < this.trucos.length;
  }

  mostrarTodasPreparaciones = false;
  mostrarTodosTrucos = false;

  verMasPreparaciones(): void {
    this.limitPreparaciones += this.LIMITE_MOBILE;
  }

  verMasTrucos(): void {
    this.limitTrucos += this.LIMITE_MOBILE;
  }

  @HostListener('window:resize')
  onResize() {
    this.isDesktop = window.innerWidth > 1240;
    this.isMobile = window.innerWidth <= 768;
  }

  constructor(
    private recetasService: RecetasService,
    private preparacionesService: PreparacionesService,
    private trucosService: TrucosService,
    private title: Title,
    private dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.isDesktop = window.innerWidth > 1240;
    this.isMobile = window.innerWidth <= 768;
    this.title.setTitle('Paraíso Para Saborear');

    this.recetasService.getRecetas().subscribe((recetas) => {
      console.log('Todas las recetas:', recetas);
      this.todasLasRecetas = recetas;

      const destacadas = recetas.filter((r) => r.destacada);
      for (let i = destacadas.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [destacadas[i], destacadas[j]] = [destacadas[j], destacadas[i]];
      }
      this.destacadas = destacadas.slice(
        0,
        this.isMobile || this.isDesktop ? 4 : 6,
      );

      // const fechaComparativa = new Date();
      // fechaComparativa.setMonth(fechaComparativa.getMonth() - 3); // Hace 3 meses

      this.ultimas = recetas
        .sort((a, b) => {
          const fechaA = (a.fechaPublicacion as any)?.toDate
            ? (a.fechaPublicacion as any).toDate().getTime()
            : new Date(a.fechaPublicacion as any).getTime();
          const fechaB = (b.fechaPublicacion as any)?.toDate
            ? (b.fechaPublicacion as any).toDate().getTime()
            : new Date(b.fechaPublicacion as any).getTime();
          return fechaB - fechaA;
        })
        // .filter((r) => {
        //   const fecha = (r.fechaPublicacion as any)?.toDate
        //     ? (r.fechaPublicacion as any).toDate()
        //     : new Date(r.fechaPublicacion as any);
        //   return fecha >= fechaComparativa;
        // })
        .slice(0, this.isMobile || this.isDesktop ? 4 : 6);

      const postresDestacadosPool = recetas.filter(
        (r) => r.tipoDePlato === 'Postre' && r.destacada === true,
      );
      for (let i = postresDestacadosPool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [postresDestacadosPool[i], postresDestacadosPool[j]] = [
          postresDestacadosPool[j],
          postresDestacadosPool[i],
        ];
      }
      this.postresDestacados = postresDestacadosPool.slice(0, 3);

      const idPostresDestacados = new Set(
        this.postresDestacados.map((r) => r.id),
      );

      const postresPool = recetas.filter(
        (r) =>
          r.tipoDePlato === 'Postre' &&
          r.categoria !== 'Mermeladas, limonadas, batidos y licores' &&
          !idPostresDestacados.has(r.id),
      );

      // Selección aleatoria de 4 sin repetición
      const shuffled = [...postresPool].sort(() => Math.random() - 0.5);
      this.postres = shuffled.slice(0, 5);

      this.cargarSugerenciaAleatoria();
      // this.cargarRecetaAleatoria();
    });

    let fragmentInicializado = false;
    combineLatest([
      this.route.queryParamMap,
      this.preparacionesService.getPreparaciones().pipe(startWith(null)),
      this.trucosService.getTrucos().pipe(startWith(null)),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([params, preparaciones, trucos]) => {
        if (preparaciones !== null) this.preparaciones = preparaciones;
        if (trucos !== null) this.trucos = trucos;
        this.sincronizarModal(params.get('modal'), preparaciones, trucos);
        if (trucos !== null && !fragmentInicializado) {
          fragmentInicializado = true;
          this.scrollAlFragment();
        }
      });
  }

  ngOnDestroy(): void {
    this.cerrarModalActivo();
  }

  private scrollAlFragment(): void {
    this.route.fragment
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((fragment) => {
        if (fragment) {
          setTimeout(() => {
            const el = document.getElementById(fragment);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }, 100);
        }
      });
  }

  cargarSugerenciaAleatoria(): void {
    if (this.todasLasRecetas.length === 0) return;

    const hoy = new Date().toDateString();
    const guardado = localStorage.getItem('pps-sugerencia-dia');

    if (guardado) {
      const { fecha, recetaId } = JSON.parse(guardado);
      if (fecha === hoy) {
        // La sugerencia de hoy ya está guardada — la usamos
        this.sugerenciaAleatoria =
          this.todasLasRecetas.find((r) => r.id === recetaId) ?? null;
        return;
      }
    }

    // No hay sugerencia de hoy — elegimos una nueva y la guardamos
    const destacadas = this.todasLasRecetas.filter((r) => r.destacada === true);
    const indice = Math.floor(Math.random() * destacadas.length);
    this.sugerenciaAleatoria = destacadas[indice];

    localStorage.setItem(
      'pps-sugerencia-dia',
      JSON.stringify({
        fecha: hoy,
        recetaId: this.sugerenciaAleatoria?.id,
      }),
    );
  }

  // cargarRecetaAleatoria(): void {
  //   if (this.todasLasRecetas.length > 0) {
  //     const indice = Math.floor(Math.random() * this.todasLasRecetas.length);
  //     this.recetaAleatoria = this.todasLasRecetas[indice];
  //   }
  // }

  abrirModalDeSugerencia(): void {
    if (this.sugerenciaAleatoria) {
      this.dialog.open(ModalComponent, {
        data: this.sugerenciaAleatoria,
        maxWidth: '560px',
        width: '100%',
        panelClass: 'modal-aleatoria',
      });
    }
  }

  // abrirModalDeAleatoria(): void {
  //   if (this.recetaAleatoria) {
  //     this.dialog.open(ModalComponent, {
  //       data: this.recetaAleatoria,
  //       maxWidth: '560px',
  //       width: '100%',
  //       panelClass: 'modal-aleatoria',
  //     });
  //   }
  // }

  verDestacadas(): void {
    this.router.navigate(['/recetas'], {
      queryParams: { destacadas: true, filtros: false, ordenacion: false },
    });
  }

  abrirModalDeInfo(
    item: Truco | Preparacion | Salsa,
    tipo: 'preparacion' | 'truco' | 'salsa',
  ): void {
    if (!item.id) {
      this.snackBar.open(
        'No se puede abrir este contenido sin identificador.',
        'Cerrar',
      );
      return;
    }
    this.actualizarModalEnUrl(`${tipo}:${item.id}`);
  }

  private actualizarModalEnUrl(valor: string | null, replaceUrl = false): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: valor },
      queryParamsHandling: 'merge',
      preserveFragment: true,
      replaceUrl,
    });
  }

  private cerrarModalActivo(): void {
    const modal = this.modalActivo;
    this.modalActivo = undefined;
    modal?.ref.close();
  }

  private sincronizarModal(
    valor: string | null,
    preparaciones: Preparacion[] | null,
    trucos: Truco[] | null,
  ): void {
    if (this.modalActivo?.valor === valor) return;
    this.cerrarModalActivo();
    if (valor === null) return;

    const [tipo, id, extra] = valor.split(':');
    if (tipo === 'preparacion' && preparaciones === null) return;
    if (tipo === 'truco' && trucos === null) return;

    let item: Preparacion | Truco | Salsa | undefined;
    if (id && extra === undefined) {
      if (tipo === 'preparacion') item = preparaciones?.find((p) => p.id === id);
      if (tipo === 'truco') item = trucos?.find((t) => t.id === id);
      if (tipo === 'salsa') item = this.salsas.find((s) => s.id === id);
    }

    if (!item) {
      this.snackBar.open(
        'El contenido de este enlace no está disponible.',
        'Cerrar',
      );
      this.actualizarModalEnUrl(null, true);
      return;
    }

    const esSalsa = tipo === 'salsa';
    const ref = this.dialog.open(ModalComponent, {
      data: { ...item, tipo: esSalsa ? 'salsa' : 'truco', tipoEnlace: tipo },
      maxWidth: '820px',
      width: '100%',
      panelClass: esSalsa ? 'modal-salsa' : 'modal-truco',
      closeOnNavigation: false,
    });
    this.modalActivo = { valor, ref };
    ref.afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.modalActivo?.ref !== ref) return;
        this.modalActivo = undefined;
        if (this.route.snapshot.queryParamMap.get('modal') === valor) {
          this.actualizarModalEnUrl(null, true);
        }
      });
  }

  salsaGradient(tipoSalsa: string): string {
    const colores = SALSA_COLORES[tipoSalsa];
    if (!colores) {
      return 'linear-gradient(180deg, #ccc, #aaa)';
    }
    return `linear-gradient(180deg, ${colores.top}, ${colores.bottom})`;
  }

  verSalsa(salsa: Salsa): void {
    this.abrirModalDeInfo(salsa, 'salsa');
  }

  verPostres(): void {
    this.router.navigate(['/recetas'], {
      queryParams: { tipo: 'Postre', filtros: false, ordenacion: false },
    });
  }

  onImageError(event: any): void {
    event.target.onerror = null;
    event.target.src = 'assets/images/placeholder.webp';
  }
}
