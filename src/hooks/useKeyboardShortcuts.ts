import { useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { NavigateFunction, NavigateOptions, To } from 'react-router-dom';
import { toast } from 'sonner';
import { navigateWithUnsavedGuard } from '@/lib/unsaved-guard';
import { useTheme } from '@/components/theme/ThemeContext';

interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
  action: () => void;
  description: string;
}

export const useKeyboardShortcuts = () => {
  const navigate = useNavigate();

  // Ref espelha o navigate atual: o listener global de keydown é registrado
  // UMA vez (deps estáveis) e as actions sempre usam o navigate mais recente.
  // Atalhos (Alt+letra) respeitam a guarda de não-salvos — navegar sobre um
  // formulário sujo pede confirmação em vez de descartar os dados.
  const navigateRef = useRef<NavigateFunction>(navigate);
  useEffect(() => {
    navigateRef.current = ((to: To | number, options?: NavigateOptions) => {
      navigateWithUnsavedGuard(() => {
        if (typeof to === 'number') navigate(to);
        else if (options !== undefined) navigate(to, options);
        else navigate(to);
      });
    }) as NavigateFunction;
  }, [navigate]);

  // Mesmo padrão do navigate: o atalho de tema lê o estado mais recente sem
  // recriar os atalhos (o listener continua registrado uma única vez).
  const { isDark, setTheme } = useTheme();
  const themeRef = useRef({ isDark, setTheme });
  useEffect(() => {
    themeRef.current = { isDark, setTheme };
  }, [isDark, setTheme]);

  const shortcuts = useMemo<ShortcutConfig[]>(
    () => [
      // Navigation shortcuts (Alt + key)
      {
        key: 'd',
        alt: true,
        action: () => navigateRef.current('/'),
        description: 'Ir para Dashboard',
      },
      {
        key: 'r',
        alt: true,
        action: () => navigateRef.current('/contas-receber'),
        description: 'Contas a Receber',
      },
      {
        key: 'p',
        alt: true,
        action: () => navigateRef.current('/contas-pagar'),
        description: 'Contas a Pagar',
      },
      {
        key: 'f',
        alt: true,
        action: () => navigateRef.current('/fluxo-caixa'),
        description: 'Fluxo de Caixa',
      },
      {
        key: 'c',
        alt: true,
        action: () => navigateRef.current('/conciliacao'),
        description: 'Conciliação',
      },
      {
        key: 'e',
        alt: true,
        action: () => navigateRef.current('/expert'),
        description: 'Expert (IA)',
      },
      { key: 'b', alt: true, action: () => navigateRef.current('/bi'), description: 'BI Gestão' },
      {
        key: 'a',
        alt: true,
        action: () => navigateRef.current('/alertas'),
        description: 'Alertas',
      },
      {
        key: 'l',
        alt: true,
        action: () => navigateRef.current('/relatorios'),
        description: 'Relatórios',
      },
      {
        key: 'o',
        alt: true,
        action: () => navigateRef.current('/aprovacoes'),
        description: 'Aprovações',
      },
      {
        key: 'i',
        alt: true,
        action: () => navigateRef.current('/clientes'),
        description: 'Clientes',
      },
      {
        key: 'u',
        alt: true,
        action: () => navigateRef.current('/fornecedores'),
        description: 'Fornecedores',
      },
      {
        key: 'n',
        alt: true,
        action: () => navigateRef.current('/notas-fiscais'),
        description: 'Notas Fiscais',
      },

      // Quick actions (Ctrl + Shift + key)
      {
        key: 'n',
        ctrl: true,
        shift: true,
        action: () => {
          const addBtn = document.querySelector('[data-add-new]') as HTMLButtonElement;
          if (addBtn) addBtn.click();
        },
        description: 'Novo registro',
      },
      {
        key: 's',
        ctrl: true,
        shift: true,
        action: () => {
          const saveBtn = document.querySelector('[data-save]') as HTMLButtonElement;
          if (saveBtn) saveBtn.click();
        },
        description: 'Salvar',
      },
      {
        key: 'e',
        ctrl: true,
        shift: true,
        action: () => {
          const exportBtn = document.querySelector('[data-export]') as HTMLButtonElement;
          if (exportBtn) exportBtn.click();
        },
        description: 'Exportar',
      },

      // Theme toggle
      {
        key: 't',
        alt: true,
        shift: true,
        action: () => {
          const { isDark: escuro, setTheme: definir } = themeRef.current;
          definir(escuro ? 'light' : 'dark');
        },
        description: 'Alternar tema',
      },

      // Refresh data
      {
        key: 'r',
        ctrl: true,
        shift: true,
        action: () => {
          window.dispatchEvent(new CustomEvent('refresh-data'));
          toast.info('Atualizando dados...');
        },
        description: 'Atualizar dados',
      },

      // Global shortcuts
      {
        key: '?',
        shift: true,
        action: () => {
          toast.info('Atalhos de Teclado', {
            description: 'Pressione Alt + ? para ver a lista completa',
            duration: 3000,
          });
        },
        description: 'Mostrar ajuda',
      },

      // Escape to close modals
      {
        key: 'Escape',
        action: () => {
          const closeButton = document.querySelector(
            '[data-state="open"] button[data-radix-collection-item]'
          ) as HTMLButtonElement;
          if (closeButton) closeButton.click();
        },
        description: 'Fechar modal/dropdown',
      },
    ],
    []
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // Ignore if user is typing in an input
      const target = event.target as HTMLElement;
      const isInputFocused =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      if (isInputFocused) {
        return;
      }

      // "/" foca o filtro local da tela ([data-filtro-local]). Shift é
      // ignorado porque em alguns layouts "/" exige Shift. Sem filtro na tela
      // a tecla segue livre (ex.: busca rápida do navegador).
      if (event.key === '/' && !event.ctrlKey && !event.altKey && !event.metaKey) {
        const filtro = document.querySelector<HTMLInputElement>('[data-filtro-local]');
        if (filtro) {
          event.preventDefault();
          filtro.focus();
          filtro.select();
        }
        return;
      }

      for (const shortcut of shortcuts) {
        const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
        const ctrlMatch = shortcut.ctrl ? event.ctrlKey : !event.ctrlKey;
        const altMatch = shortcut.alt ? event.altKey : !event.altKey;
        const shiftMatch = shortcut.shift ? event.shiftKey : !event.shiftKey;

        if (keyMatch && ctrlMatch && altMatch && shiftMatch) {
          event.preventDefault();
          shortcut.action();
          break;
        }
      }
    },
    [shortcuts]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return shortcuts;
};

export const getShortcutsList = () => [
  {
    category: 'Navegação',
    shortcuts: [
      { keys: ['Alt', 'D'], description: 'Dashboard' },
      { keys: ['Alt', 'R'], description: 'Contas a Receber' },
      { keys: ['Alt', 'P'], description: 'Contas a Pagar' },
      { keys: ['Alt', 'F'], description: 'Fluxo de Caixa' },
      { keys: ['Alt', 'C'], description: 'Conciliação' },
      { keys: ['Alt', 'E'], description: 'Expert (IA)' },
      { keys: ['Alt', 'B'], description: 'BI Gestão' },
      { keys: ['Alt', 'A'], description: 'Alertas' },
      { keys: ['Alt', 'L'], description: 'Relatórios' },
      { keys: ['Alt', 'O'], description: 'Aprovações' },
      { keys: ['Alt', 'I'], description: 'Clientes' },
      { keys: ['Alt', 'U'], description: 'Fornecedores' },
      { keys: ['Alt', 'N'], description: 'Notas Fiscais' },
    ],
  },
  {
    category: 'Ações Rápidas',
    shortcuts: [
      { keys: ['Ctrl', 'Shift', 'N'], description: 'Novo registro' },
      { keys: ['Ctrl', 'Shift', 'S'], description: 'Salvar' },
      { keys: ['Ctrl', 'Shift', 'E'], description: 'Exportar' },
      { keys: ['Ctrl', 'Shift', 'R'], description: 'Atualizar dados' },
      { keys: ['Alt', 'Shift', 'T'], description: 'Alternar tema' },
    ],
  },
  {
    category: 'Geral',
    shortcuts: [
      { keys: ['Ctrl', 'K'], description: 'Abrir paleta de comandos' },
      { keys: ['/'], description: 'Filtrar nesta tela' },
      { keys: ['Esc'], description: 'Fechar modal/dropdown' },
      { keys: ['Alt', '?'], description: 'Lista de atalhos' },
    ],
  },
];
