import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ehMenuRequisicoes, esquecerFiltros } from './lib/filtrosRequisicoes';
import { AuthProvider } from './contexts/AuthContext';
import { BloqueioProvider } from './contexts/BloqueioContext';
import AppLayout from './components/layout/AppLayout';
import Login from './pages/Login';
import { Toaster } from "@/components/ui/sonner";
import { audioService } from './lib/audio';
import { lerSaida } from './lib/saidaDeSom';
import RequireAlmoxarifado from './components/RequireAlmoxarifado';

// Telas do fluxo do solicitante: carregam junto com o app.
import Dashboard from './pages/Dashboard';
import NovaRequisicao from './pages/requisicoes/NovaRequisicao';
import ListaRequisicoes from './pages/requisicoes/ListaRequisicoes';
import DetalheRequisicao from './pages/requisicoes/DetalheRequisicao';

// Telas só do almoxarifado: carregam sob demanda. Sem isto, uma camareira
// baixava no celular a biblioteca de gráficos, a de PDF e a de planilhas
// para abrir uma tela que ela nunca vai usar.
const Separacao = lazy(() => import('./pages/requisicoes/Separacao'));
const ListaReposicao = lazy(() => import('./pages/requisicoes/ListaReposicao'));
const CotacaoReposicao = lazy(() => import('./pages/requisicoes/CotacaoReposicao'));
const Usuarios = lazy(() => import('./pages/admin/Usuarios'));
const Itens = lazy(() => import('./pages/admin/Itens'));
const AjudaSobre = lazy(() => import('./pages/AjudaSobre'));
const NovoChurrasco = lazy(() => import('./pages/churrasco/NovoChurrasco'));
const NovoEvento = lazy(() => import('./pages/eventos/NovoEvento'));
const ModoTv = lazy(() => import('./pages/ModoTv'));

const CarregandoTela = () => (
  <div className="flex items-center justify-center py-20 text-slate-600 font-medium">
    Carregando...
  </div>
);

/** Fora do menu Requisições (outro menu, login), os filtros da lista são esquecidos. */
function EsquecerFiltrosForaDasRequisicoes() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!ehMenuRequisicoes(pathname)) esquecerFiltros();
  }, [pathname]);
  return null;
}

export default function App() {
  useEffect(() => {
    // Som numa saída escolhida: já deixa pronto, para o primeiro toque sair nela.
    if (lerSaida()) audioService.init();

    const handleGlobalClick = (e: MouseEvent) => {
      // Initialize audio on first click anywhere
      audioService.init();

      const target = e.target as HTMLElement;
      const isClickable = target.closest('button') || target.closest('a') || target.closest('[role="button"]');
      
      if (isClickable) {
        audioService.playClick();
      }
    };

    window.addEventListener('click', handleGlobalClick, true); // Use capture to get it early
    
    return () => {
      window.removeEventListener('click', handleGlobalClick, true);
    };
  }, []);

  return (
    <AuthProvider>
      <BloqueioProvider>
      <BrowserRouter>
        <Toaster position="top-right" richColors />
        <EsquecerFiltrosForaDasRequisicoes />
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route element={<AppLayout />}>
            <Route path="/" element={<Dashboard />} />
            
            {/* Requisições */}
            <Route path="/requisicoes" element={<ListaRequisicoes />} />
            <Route path="/requisicoes/nova" element={<NovaRequisicao />} />
            <Route path="/requisicoes/:id/editar" element={<NovaRequisicao />} />
            <Route path="/requisicoes/:id" element={<DetalheRequisicao />} />
            <Route path="/ajuda" element={<Suspense fallback={<CarregandoTela />}><AjudaSobre /></Suspense>} />

            {/* Restrito ao Almoxarifado: separação, compras e cadastros */}
            <Route element={<RequireAlmoxarifado />}>
              <Route path="/requisicoes/:id/separacao" element={<Suspense fallback={<CarregandoTela />}><Separacao /></Suspense>} />
              <Route path="/reposicao" element={<Suspense fallback={<CarregandoTela />}><ListaReposicao /></Suspense>} />
              <Route path="/reposicao/cotacao/:lote" element={<Suspense fallback={<CarregandoTela />}><CotacaoReposicao /></Suspense>} />
              <Route path="/churrascos" element={<Navigate to="/requisicoes?tipo=CHURRASCO" replace />} />
              <Route path="/churrascos/novo" element={<Suspense fallback={<CarregandoTela />}><NovoChurrasco /></Suspense>} />
              <Route path="/eventos" element={<Navigate to="/requisicoes?tipo=BUFFET" replace />} />
              <Route path="/eventos/novo" element={<Suspense fallback={<CarregandoTela />}><NovoEvento /></Suspense>} />
              <Route path="/admin/usuarios" element={<Suspense fallback={<CarregandoTela />}><Usuarios /></Suspense>} />
              <Route path="/admin/itens" element={<Suspense fallback={<CarregandoTela />}><Itens /></Suspense>} />
            </Route>
          </Route>

          {/* TV do almoxarifado: tela cheia, sem menu. */}
          <Route element={<RequireAlmoxarifado />}>
            <Route path="/tv" element={<Suspense fallback={<CarregandoTela />}><ModoTv /></Suspense>} />
          </Route>

          {/* Endereço inexistente (link velho, erro de digitação) caía numa
              tela totalmente em branco. Agora volta para o início. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </BloqueioProvider>
    </AuthProvider>
  );
}
