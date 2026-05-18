/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import JSZip from 'jszip';
import { 
  Upload, 
  Gavel, 
  Users, 
  FileText, 
  LayoutDashboard, 
  CheckCircle2, 
  Search,
  Coins,
  ChevronRight,
  TrendingUp,
  Download,
  MoreVertical,
  Crown,
  ShieldCheck,
  Edit2,
  Save,
  X,
  LogIn,
  LogOut
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatCurrency } from './lib/utils';
import { 
  auth, 
  db, 
  googleProvider,
  signInWithPopup,
  onAuthStateChanged,
  User,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  onSnapshot,
  deleteDoc,
  Timestamp,
  serverTimestamp,
  OperationType,
  handleFirestoreError
} from './lib/firebase';

interface Bid {
  user: string;
  value: number;
}

interface Winner {
  name: string;
  quantity: number;
  displayName?: string;
}

interface Lot {
  id: string;
  description: string;
  type: 'lance_livre' | 'preco_fixo';
  unitValue: number;
  winners: Winner[];
  bids: Bid[];
}

interface ClientLot {
  lotId: string;
  description: string;
  value: number;
  quantity: number;
  totalLotValue: number;
}

interface Client {
  name: string;
  totalPurchase: number;
  arrematados: ClientLot[];
  displayName?: string;
}

interface AuctionData {
  totalLots: number;
  lots: Lot[];
  clients: Client[];
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [auctionData, setAuctionData] = useState<AuctionData | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'lots' | 'clients' | 'prompt' | 'history'>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [nameMappings, setNameMappings] = useState<Record<string, string>>({});
  const [savedAuctions, setSavedAuctions] = useState<any[]>([]);
  const [editingClient, setEditingClient] = useState<{ id: string, name: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Monitor Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Load initial data from Firestore
  useEffect(() => {
    if (!user) return;

    // Listen to client mappings
    const unsubscribeMappings = onSnapshot(collection(db, 'clientMappings'), (snapshot) => {
      const mappings: Record<string, string> = {};
      snapshot.forEach(doc => {
        mappings[doc.id] = doc.data().displayName;
      });
      setNameMappings(mappings);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'clientMappings');
    });

    // Listen to auctions history
    const q = query(collection(db, 'auctions'), orderBy('createdAt', 'desc'));
    const unsubscribeAuctions = onSnapshot(q, (snapshot) => {
      const auctions: any[] = [];
      snapshot.forEach(doc => {
        auctions.push({ ...doc.data(), id: doc.id });
      });
      setSavedAuctions(auctions);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'auctions');
    });

    return () => {
      unsubscribeMappings();
      unsubscribeAuctions();
    };
  }, [user]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = () => auth.signOut();

  const handleDeleteAuction = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Tem certeza que deseja excluir esse leilão do histórico?')) return;
    try {
      await deleteDoc(doc(db, 'auctions', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `auctions/${id}`);
    }
  };

  const handlePrintClientReceipt = (client: Client) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const displayName = getDisplayName(client.name);
    const date = new Date().toLocaleDateString();

    const html = `
      <html>
        <head>
          <title>Recibo - ${displayName}</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #1a1a1a; }
            .header { text-align: center; border-bottom: 2px solid #D4AF37; padding-bottom: 20px; margin-bottom: 30px; }
            .company { font-size: 24px; font-weight: bold; color: #1A2B3C; margin: 0; }
            .subtitle { font-size: 14px; text-transform: uppercase; letter-spacing: 2px; color: #D4AF37; }
            .details { display: flex; justify-content: space-between; margin-bottom: 40px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th { text-align: left; background: #f8f9fa; padding: 12px; border-bottom: 2px solid #eee; }
            td { padding: 12px; border-bottom: 1px solid #eee; }
            .total { text-align: right; font-size: 20px; font-weight: bold; padding-top: 20px; border-top: 2px solid #1A2B3C; }
            .footer { text-align: center; margin-top: 50px; font-size: 12px; color: #666; font-style: italic; }
            @media print { .no-print { display: none; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="company">RAINHA NUMISMÁTICA</h1>
            <div class="subtitle">Guardiões da História</div>
          </div>
          <div class="details">
            <div>
              <strong>CLIENTE:</strong> ${displayName}<br>
              <strong>DATA:</strong> ${date}
            </div>
            <div>
              <strong>RECIBO Nº:</strong> ${Math.floor(Math.random() * 100000).toString().padStart(6, '0')}
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Descrição do Lote</th>
                <th>Qtd</th>
                <th>Vlr Unit.</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              ${client.arrematados.map(item => `
                <tr>
                  <td>${item.description}</td>
                  <td>${item.quantity || 1}</td>
                  <td>${formatCurrency(item.value)}</td>
                  <td>${formatCurrency(item.value * (item.quantity || 1))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="total">Total Arrematado: ${formatCurrency(client.totalPurchase)}</div>
          <div class="footer">
            "Preservando o passado, construindo o futuro."<br>
            Este documento é um informativo de arremates e não substitui NF-e.
          </div>
          <script>window.print();</script>
        </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleRename = async (originalName: string, newName: string) => {
    if (!newName.trim() || !user) return;
    
    try {
      await setDoc(doc(db, 'clientMappings', originalName), {
        originalName,
        displayName: newName.trim(),
        updatedAt: serverTimestamp()
      });
      setEditingClient(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `clientMappings/${originalName}`);
    }
  };

  const getDisplayName = (originalName: string) => nameMappings[originalName] || originalName;

  // Logo Component
  const BrandLogo = () => (
    <div className="flex flex-col items-center gap-3">
      <div className="w-16 h-16 bg-brand-navy rounded-2xl flex items-center justify-center shadow-2xl shadow-blue-900/40 border border-brand-gold/30">
        <div className="relative">
          <Crown className="text-brand-gold w-8 h-8" />
          <div className="absolute -top-1 -right-1 w-2 h-2 bg-brand-gold rounded-full blur-[2px] animate-pulse" />
        </div>
      </div>
      <div className="text-center">
        <h2 className="text-sm font-serif font-bold leading-tight text-brand-navy">RAINHA</h2>
        <span className="text-[8px] uppercase tracking-[0.3em] text-brand-gold-dark font-bold">NUMISMÁTICA</span>
      </div>
    </div>
  );

  const sampleText = `
[20:00] Admin: Lote 01 - Moeda 960 Reis. Lance inicial 300.
[20:01] Marcos: 310
[20:02] Pedro: 320
[20:03] Admin: Vendido para Pedro por 320.
[20:05] Admin: PROMOÇÃO! Lote 02 - Moedas Coleção. Preço fixo R$ 50 cada (10 disponíveis).
[20:06] João: EU
[20:06] Maria: EU QUERO
[20:07] Marcos: MINHA
[20:07] João: EU MAIS UMA (EU 2)
[20:08] Admin: Lote 03 - BRINDE especial para quem responder primeiro.
[20:08] Maria: EU
[20:09] Admin: Brinde para Maria!
  `;

  const useSample = () => {
    setIsProcessing(true);
    setTimeout(async () => {
      try {
        const response = await fetch('/api/parse-auction', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatText: sampleText }),
        });
        const data = await response.json();
        const extractedData = data.auctionData;
        setAuctionData(extractedData);
        
        if (user) {
          const auctionId = `sample-${Date.now()}`;
          await setDoc(doc(db, 'auctions', auctionId), {
            ...extractedData,
            createdAt: serverTimestamp(),
            isSample: true
          });
        }
      } catch (error) {
        alert('Erro ao processar exemplo');
      } finally {
        setIsProcessing(false);
      }
    }, 1000);
  };

  const systemPrompt = `Você é um especialista em numismática da "Rainha Numismática".
Sua missão é extrair arremates de conversas de WhatsApp com precisão cirúrgica.

REGRAS DE IDENTIFICAÇÃO DE CLIENTES:
1. NOME > NÚMERO: Se houver um nome associado ao número (ex: "+55... ~Nome"), use o Nome.
2. SEM ABREVIAÇÕES: Mantenha o nome completo para fácil identificação pelo leiloeiro.
3. SEM NOME: Se houver apenas o número, use o número completo.

MODELOS SUPORTADOS:
1. LANCE LIVRE: Maior valor numérico vence.
2. PREÇO FIXO: Usuários garantem unidades ao dizer "EU", "QUERO", etc. Continue registrando TODOS os pedidos até fechar o lote.
3. BRINDES: Lotes com valor 0 que devem ser registrados para o ganhador designado.

Retorne JSON: 
{ lots: [{ id, type, description, unitValue, winners: [{name, quantity}], bids: [] }], clients: [{ name, totalPurchase, arrematados: [{ lotId, description, value, quantity, totalLotValue }] }] }`;

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    
    try {
      let text = '';
      if (file.name.endsWith('.zip')) {
        const zip = new JSZip();
        const contents = await zip.loadAsync(file);
        // Look for _chat.txt (iOS) or the only .txt file (Android)
        const chatFile = Object.values(contents.files).find(f => f.name.endsWith('.txt'));
        if (chatFile) {
          text = await chatFile.async('text');
        } else {
          throw new Error('Arquivo de chat não encontrado no ZIP');
        }
      } else {
        text = await file.text();
      }

      if (!text || text.trim().length < 10) {
        throw new Error('O arquivo parece estar vazio ou é inválido.');
      }

      const response = await fetch('/api/parse-auction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatText: text }),
      });
      
      const data = await response.json();
      if (data.status === 'success') {
        const extractedData = data.auctionData;
        setAuctionData(extractedData);
        
        if (user) {
          const auctionId = `auc-${Date.now()}`;
          await setDoc(doc(db, 'auctions', auctionId), {
            ...extractedData,
            createdAt: serverTimestamp()
          });
        }
      } else {
        alert('Erro ao processar conversa: ' + (data.error || 'Erro desconhecido'));
      }
    } catch (error: any) {
      console.error(error);
      alert('Erro: ' + (error.message || 'Falha ao ler arquivo'));
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const filteredLots = auctionData?.lots.map(lot => ({
    ...lot,
    winners: lot.winners.map(w => ({ ...w, displayName: getDisplayName(w.name) }))
  })).filter(lot => 
    lot.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    lot.id.includes(searchQuery) ||
    lot.winners.some(w => w.displayName.toLowerCase().includes(searchQuery.toLowerCase()))
  ) || [];

  const filteredClients = auctionData?.clients.map(client => ({
    ...client,
    displayName: getDisplayName(client.name)
  })).filter(client => 
    client.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    client.name.includes(searchQuery)
  ) || [];

  const totalRevenue = auctionData?.lots.reduce((acc, lot) => {
    const lotTotal = lot.winners.reduce((sum, w) => sum + (lot.unitValue * w.quantity), 0);
    return acc + lotTotal;
  }, 0) || 0;

  const globalStats = {
    totalValue: savedAuctions.reduce((acc, auc) => acc + (auc.lots?.reduce((sum: number, lot: any) => sum + (lot.unitValue * lot.winners.reduce((s: number, w: any) => s + w.quantity, 0)), 0) || 0), 0),
    totalAuctions: savedAuctions.length,
    totalLots: savedAuctions.reduce((acc, auc) => acc + (auc.lots?.length || 0), 0)
  };

  return (
    <div className="min-h-screen bg-brand-paper text-brand-navy font-sans selection:bg-amber-100">
      {/* Sidebar / Navigation */}
      <nav className="fixed bottom-0 left-0 w-full h-20 bg-brand-navy border-t border-brand-gold/20 shadow-2xl z-50 flex flex-row items-center justify-around px-6 lg:fixed lg:left-0 lg:top-0 lg:h-full lg:w-24 lg:flex-col lg:border-r lg:border-t-0 lg:py-10">
        <div className="hidden lg:block">
          <BrandLogo />
        </div>
        
        <div className="flex flex-row lg:flex-col gap-4 lg:gap-8 lg:mt-16">
          <NavIcon 
            icon={<LayoutDashboard />} 
            active={activeTab === 'overview'} 
            onClick={() => setActiveTab('overview')} 
            label="Geral"
            variant="dark"
          />
          <NavIcon 
            icon={<Gavel />} 
            active={activeTab === 'lots'} 
            onClick={() => setActiveTab('lots')} 
            label="Lotes"
            variant="dark"
          />
          <NavIcon 
            icon={<Users />} 
            active={activeTab === 'clients'} 
            onClick={() => setActiveTab('clients')} 
            label="Clientes"
            variant="dark"
          />
          <NavIcon 
            icon={<FileText />} 
            active={activeTab === 'prompt'} 
            onClick={() => setActiveTab('prompt')} 
            label="Prompt"
            variant="dark"
          />
          <NavIcon 
            icon={<FileText className="rotate-180" />} 
            active={activeTab === 'history'} 
            onClick={() => setActiveTab('history')} 
            label="Histórico"
            variant="dark"
          />
        </div>

        <div className="hidden lg:flex mt-auto flex-col items-center gap-6">
          <div className="[writing-mode:vertical-lr] rotate-180 text-[10px] uppercase tracking-[0.5em] font-bold text-brand-gold/40">
            GUARDIÕES DA HISTÓRIA
          </div>
          {user && (
            <button 
              onClick={handleLogout}
              className="w-12 h-12 rounded-xl flex items-center justify-center text-red-400 hover:bg-white/5 transition-all group"
              title="Sair"
            >
              <LogOut className="w-5 h-5" />
            </button>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main className="pb-32 lg:pb-12 lg:pl-36 pr-8 py-12 max-w-7xl mx-auto px-4 lg:px-8">
        <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-16 gap-8">
          <div>
            <div className="lg:hidden mb-6">
              <BrandLogo />
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-gold/10 border border-brand-gold/20 rounded-full mb-4">
              <ShieldCheck className="w-3 h-3 text-brand-gold" />
              <span className="text-[10px] font-bold text-brand-gold-dark uppercase tracking-wider">SOMOS OS GUARDIÕES DA HISTÓRIA</span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-serif font-medium tracking-tight mb-2 text-brand-navy">Rainha Numismática</h1>
            <p className="text-brand-sepia text-sm lg:text-base">SaaS de Gestão Inteligente de Leilões</p>
          </div>
          
          <div className="flex items-center gap-4">
            {user && (
              <div className="hidden sm:flex items-center gap-3 pr-4 border-r border-[#E5E0DA]">
                <div className="text-right">
                  <p className="text-[10px] font-bold text-brand-navy uppercase tracking-wider">{user.displayName}</p>
                  <p className="text-[9px] text-brand-sepia">{user.email}</p>
                </div>
                {user.photoURL && (
                  <img src={user.photoURL} alt="Profile" className="w-10 h-10 rounded-full border-2 border-brand-gold/30" referrerPolicy="no-referrer" />
                )}
              </div>
            )}
            
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E867E]" />
              <input 
                type="text" 
                placeholder="Buscar lotes, clientes..."
                className="pl-10 pr-4 py-2 bg-white border border-[#E5E0DA] rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 w-64 transition-all"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing}
              className="flex items-center gap-2 px-6 py-2.5 bg-brand-navy text-brand-paper border border-brand-gold/30 rounded-full text-sm font-medium hover:bg-brand-navy/90 transition-colors disabled:opacity-50 shadow-xl shadow-blue-900/10"
            >
              {isProcessing ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Processando...
                </span>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Importar Chat
                </>
              )}
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept=".txt,.zip" 
              onChange={handleFileUpload} 
            />
          </div>
        </header>

        {!isAuthReady ? (
          <div className="flex flex-col items-center justify-center h-[60vh]">
             <div className="w-12 h-12 border-4 border-brand-gold/20 border-t-brand-gold rounded-full animate-spin" />
          </div>
        ) : !user ? (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center h-[60vh] text-center"
          >
            <div className="w-24 h-24 bg-brand-navy rounded-3xl flex items-center justify-center mb-8 shadow-2xl border border-brand-gold/20">
              <Crown className="w-12 h-12 text-brand-gold" />
            </div>
            <h2 className="text-3xl font-serif font-medium mb-4">Acesso Restrito</h2>
            <p className="text-brand-sepia max-w-sm mx-auto mb-10">
              Acesse o painel dos Guardiões da História para gerenciar seus leilões com segurança.
            </p>
            <button 
              onClick={handleLogin}
              className="flex items-center gap-3 px-8 py-4 bg-brand-navy text-white rounded-2xl font-bold hover:bg-brand-navy/90 transition-all shadow-xl border border-brand-gold/30 group"
            >
              <LogIn className="w-5 h-5 group-hover:scale-110 transition-transform" />
              Entrar com Google
            </button>
          </motion.div>
        ) : !auctionData && !isProcessing ? (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-12"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <StatCard 
                title="Movimentação Global" 
                value={formatCurrency(globalStats.totalValue)} 
                icon={<TrendingUp className="text-green-600" />}
              />
              <StatCard 
                title="Leilões Processados" 
                value={globalStats.totalAuctions} 
                icon={<FileText className="text-blue-600" />}
              />
              <StatCard 
                title="Lotes Totalizados" 
                value={globalStats.totalLots} 
                icon={<Gavel className="text-amber-600" />}
              />
            </div>

            <div className="bg-white border border-[#E5E0DA] rounded-3xl p-12 text-center relative overflow-hidden group">
              <div className="absolute inset-0 bg-brand-gold/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10">
                <div className="w-20 h-20 bg-brand-navy rounded-2xl flex items-center justify-center mx-auto mb-8 shadow-xl border border-brand-gold/20">
                  <Upload className="w-8 h-8 text-brand-gold" />
                </div>
                <h2 className="text-3xl font-serif font-medium mb-4">Iniciar Novo Processamento</h2>
                <p className="text-brand-sepia max-w-md mx-auto mb-10">
                  Importe o histórico de chat do WhatsApp (.txt ou .zip) para que nosso Especialista Numismático possa extrair todos os arremates automaticamente.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-3 px-8 py-4 bg-brand-navy text-white rounded-2xl font-bold hover:bg-brand-navy/90 transition-all shadow-xl border border-brand-gold/30"
                  >
                    <Upload className="w-5 h-5" />
                    Selecionar Arquivo
                  </button>
                  <button 
                    onClick={useSample}
                    className="flex items-center gap-3 px-8 py-4 bg-white text-brand-navy rounded-2xl font-bold hover:bg-brand-ash transition-all border border-brand-gold/20"
                  >
                    <TrendingUp className="w-5 h-5 text-brand-gold" />
                    Ver Demonstração
                  </button>
                </div>
              </div>
            </div>

            {savedAuctions.length > 0 && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-2xl font-serif font-medium">Atividades Recentes</h3>
                  <button onClick={() => setActiveTab('history')} className="text-brand-gold font-bold text-sm hover:underline">Ver Histórico Completo</button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {savedAuctions.slice(0, 4).map((auc, i) => (
                    <div 
                      key={i} 
                      className="bg-white border border-[#E5E0DA] rounded-3xl p-6 hover:shadow-xl transition-all cursor-pointer group flex justify-between items-center"
                      onClick={() => {
                        setAuctionData(auc);
                        setActiveTab('overview');
                      }}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-brand-navy/5 rounded-xl flex items-center justify-center text-brand-navy">
                          <FileText className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="font-bold text-sm">Leilão {auc.id.slice(-4)}</p>
                          <p className="text-xs text-brand-sepia">{new Date(auc.createdAt?.seconds * 1000 || Date.now()).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-brand-sepia group-hover:text-brand-gold transition-colors" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        ) : auctionData ? (
          <div className="space-y-10">
            {activeTab === 'overview' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="grid grid-cols-1 md:grid-cols-3 gap-6"
              >
                <StatCard 
                  title="Total de Lotes" 
                  value={auctionData.totalLots} 
                  icon={<Gavel className="text-amber-600" />}
                  trend="+12% em relação ao último"
                />
                <StatCard 
                  title="Valor Total Arrematado" 
                  value={formatCurrency(totalRevenue)} 
                  icon={<TrendingUp className="text-green-600" />}
                  trend="Recorde de vendas!"
                />
                <StatCard 
                  title="Total de Compradores" 
                  value={auctionData.clients.length} 
                  icon={<Users className="text-blue-600" />}
                />

                <div className="md:col-span-2 bg-white border border-[#E5E0DA] rounded-3xl p-8">
                  <div className="flex justify-between items-center mb-8">
                    <h3 className="text-xl font-serif font-medium">Lotes Recentes</h3>
                    <button onClick={() => setActiveTab('lots')} className="text-[#D4AF37] text-sm font-medium hover:underline">Ver todos</button>
                  </div>
                  <div className="space-y-4">
                    {auctionData.lots.slice(0, 5).map((lot) => (
                      <div key={lot.id} className="flex items-center justify-between p-4 border border-[#F5F2EF] rounded-2xl hover:bg-[#FDFCFB] transition-colors border-l-4 border-l-[#D4AF37]">
                        <div className="flex items-center gap-4">
                          <span className="text-xs font-mono font-bold text-[#D4AF37] bg-[#FDF7E5] px-2 py-1 rounded">LOT {lot.id}</span>
                          <div>
                            <p className="font-medium text-sm">{lot.description}</p>
                            <p className="text-xs text-[#8E867E]">
                              {lot.winners.length > 0 
                                ? `Arrematado por: ${lot.winners.map(w => `${w.displayName}${w.quantity > 1 ? ` (${w.quantity} unidades)` : ''}`).join(', ')}` 
                                : 'Sem arrematante'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-sm">
                            {formatCurrency(lot.winners.reduce((sum, w) => sum + (lot.unitValue * w.quantity), 0))}
                          </p>
                          <span className="text-[10px] uppercase tracking-wider text-[#8E867E] group-hover:text-brand-gold transition-colors">
                            {lot.type === 'preco_fixo' ? 'Preço Fixo' : 'Lance Livre'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-[#E5E0DA] rounded-3xl p-8">
                  <h3 className="text-xl font-serif font-medium mb-8">Top Compradores</h3>
                  <div className="space-y-6">
                    {auctionData.clients.slice(0, 5).sort((a, b) => b.totalPurchase - a.totalPurchase).map((client, idx) => (
                      <div key={client.name} className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-[#F5F2EF] rounded-full flex items-center justify-center font-bold text-xs">
                          {idx + 1}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">{client.displayName}</p>
                          <div className="w-full bg-[#F5F2EF] h-1.5 rounded-full mt-1 overflow-hidden">
                            <div 
                              className="bg-[#D4AF37] h-full rounded-full" 
                              style={{ width: `${(client.totalPurchase / (auctionData.clients[0]?.totalPurchase || 1)) * 100}%` }} 
                            />
                          </div>
                        </div>
                        <p className="font-bold text-sm">{formatCurrency(client.totalPurchase)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'lots' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-white border border-[#E5E0DA] rounded-3xl overflow-hidden"
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F5F2EF] text-[#8E867E] text-[10px] uppercase tracking-[0.1em]">
                      <th className="py-4 px-8 border-b border-[#E5E0DA]">Lote</th>
                      <th className="py-4 px-8 border-b border-[#E5E0DA]">Modelo</th>
                      <th className="py-4 px-8 border-b border-[#E5E0DA]">Descrição</th>
                      <th className="py-4 px-8 border-b border-[#E5E0DA]">Vlr Unit.</th>
                      <th className="py-4 px-8 border-b border-[#E5E0DA]">Arrematantes</th>
                      <th className="py-4 px-8 border-b border-[#E5E0DA]">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLots.map((lot) => (
                      <tr key={lot.id} className="hover:bg-[#FDFCFB] transition-colors group">
                        <td className="py-6 px-8 border-b border-[#F5F2EF] font-mono text-xs font-bold text-[#D4AF37]">{lot.id}</td>
                        <td className="py-6 px-8 border-b border-[#F5F2EF]">
                          <span className={cn(
                            "px-2 py-1 rounded text-[9px] font-bold uppercase",
                            lot.type === 'preco_fixo' ? "bg-purple-50 text-purple-600" : "bg-blue-50 text-blue-600"
                          )}>
                            {lot.type === 'preco_fixo' ? 'Fixo' : 'Livre'}
                          </span>
                        </td>
                        <td className="py-6 px-8 border-b border-[#F5F2EF] font-medium text-sm">{lot.description}</td>
                        <td className="py-6 px-8 border-b border-[#F5F2EF] text-sm text-[#8E867E]">{formatCurrency(lot.unitValue)}</td>
                        <td className="py-6 px-8 border-b border-[#F5F2EF] text-sm max-w-xs">
                          <div className="flex flex-wrap gap-2">
                            {lot.winners.length > 0 ? lot.winners.map((w, idx) => (
                              <span key={idx} className="inline-block px-2 py-0.5 bg-brand-navy/5 border border-brand-navy/10 rounded text-[10px] font-medium">
                                {w.displayName} {w.quantity > 1 && <b className="text-brand-gold ml-1">x{w.quantity}</b>}
                              </span>
                            )) : '---'}
                          </div>
                        </td>
                        <td className="py-6 px-8 border-b border-[#F5F2EF] text-sm font-bold">
                          {formatCurrency(lot.winners.reduce((sum, w) => sum + (lot.unitValue * w.quantity), 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </motion.div>
            )}

            {activeTab === 'clients' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {filteredClients.map((client) => (
                  <div key={client.name} className="bg-white border border-[#E5E0DA] rounded-3xl p-8 flex flex-col hover:shadow-xl hover:shadow-amber-900/5 transition-all">
                    <div className="flex justify-between items-start mb-6">
                      <div className="w-14 h-14 bg-[#F5F2EF] rounded-full flex items-center justify-center text-[#D4AF37]">
                        <Users className="w-7 h-7" />
                      </div>
                      <div className="flex flex-col items-end">
                        <div className="text-right mb-2">
                          <p className="text-[10px] uppercase tracking-wider text-[#8E867E] mb-1">Fatura Total</p>
                          <p className="text-xl font-bold">{formatCurrency(client.totalPurchase)}</p>
                        </div>
                        <button 
                          onClick={() => setEditingClient({ id: client.name, name: client.displayName })}
                          className="p-2 hover:bg-brand-ash rounded-lg text-brand-sepia hover:text-brand-gold transition-colors"
                          title="Editar Cadastro"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    
                    <div className="mb-4">
                      {editingClient?.id === client.name ? (
                        <div className="flex items-center gap-2">
                          <input 
                            autoFocus
                            type="text" 
                            className="flex-1 px-3 py-1.5 bg-brand-ash border border-brand-gold/30 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-brand-gold"
                            value={editingClient.name}
                            onChange={(e) => setEditingClient({ ...editingClient, name: e.target.value })}
                            onKeyDown={(e) => e.key === 'Enter' && handleRename(client.name, editingClient.name)}
                          />
                          <button onClick={() => handleRename(client.name, editingClient.name)} className="p-1.5 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors">
                            <Save className="w-4 h-4" />
                          </button>
                          <button onClick={() => setEditingClient(null)} className="p-1.5 bg-gray-200 text-gray-600 rounded-lg hover:bg-gray-300 transition-colors">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div>
                          <h4 className="text-lg font-serif font-medium leading-tight">{client.displayName}</h4>
                          {client.displayName !== client.name && (
                            <p className="text-[9px] text-brand-sepia font-mono mt-1 opacity-60">ID Original: {client.name}</p>
                          )}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex-1 space-y-3">
                      <p className="text-[10px] uppercase tracking-wider text-[#8E867E]">Peças Arrematadas ({client.arrematados.length})</p>
                      <div className="max-h-48 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
                        {client.arrematados.map((item, i) => (
                          <div key={i} className="flex justify-between items-center text-xs p-2 bg-[#FDFCFB] border border-[#F5F2EF] rounded-lg">
                            <div className="flex flex-col">
                              <span className="font-medium truncate mr-2">{item.description}</span>
                              <span className="text-[9px] text-brand-sepia">Qtd: {item.quantity || 1}</span>
                            </div>
                            <span className="font-bold whitespace-nowrap">{formatCurrency(item.value * (item.quantity || 1))}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    <button 
                      onClick={() => handlePrintClientReceipt(client)}
                      className="w-full mt-6 py-3 border border-[#E5E0DA] bg-brand-navy text-white rounded-2xl text-xs font-semibold hover:bg-brand-gold hover:text-brand-navy hover:border-brand-gold transition-all flex items-center justify-center gap-2"
                    >
                      <FileText className="w-3 h-3" />
                      Imprimir Recibo de Arremates
                    </button>
                  </div>
                ))}
              </motion.div>
            )}

            {activeTab === 'prompt' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-brand-navy text-brand-paper rounded-3xl p-10 font-mono text-sm leading-relaxed border border-brand-gold/20 shadow-2xl shadow-blue-900/20"
              >
                <div className="flex justify-between items-center mb-8">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-brand-gold rounded-xl flex items-center justify-center">
                      <Crown className="text-brand-navy w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-serif font-medium text-white">Prompt Especialista</h3>
                  </div>
                  <button 
                    onClick={() => navigator.clipboard.writeText(systemPrompt)}
                    className="px-4 py-2 bg-brand-paper/5 border border-brand-paper/10 rounded-lg hover:bg-brand-paper/10 transition-colors text-xs uppercase tracking-wider font-bold"
                  >
                    Copiar Prompt
                  </button>
                </div>
                <pre className="whitespace-pre-wrap break-words opacity-80 border-t border-brand-paper/10 pt-8 mt-8">
                  {systemPrompt}
                </pre>
              </motion.div>
            )}

            {activeTab === 'history' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-6"
              >
                <h3 className="text-2xl font-serif font-medium mb-8">Histórico de Leilões</h3>
                {savedAuctions.length === 0 ? (
                  <div className="bg-white border border-[#E5E0DA] rounded-3xl p-12 text-center text-brand-sepia">
                    Nenhum leilão salvo no histórico.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {savedAuctions.map((auc, i) => (
                      <div 
                        key={i} 
                        className="bg-white border border-[#E5E0DA] rounded-3xl p-6 hover:shadow-xl transition-all cursor-pointer group"
                        onClick={() => {
                          setAuctionData(auc);
                          setActiveTab('overview');
                        }}
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex items-center gap-2">
                            <div className="px-3 py-1 bg-brand-gold/10 text-brand-gold-dark rounded-full text-[10px] font-bold uppercase tracking-wider">
                              {new Date(auc.createdAt?.seconds * 1000 || Date.now()).toLocaleDateString()}
                            </div>
                            <button 
                              onClick={(e) => handleDeleteAuction(auc.id, e)}
                              className="p-1 hover:bg-red-50 text-red-400 rounded transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <ChevronRight className="w-5 h-5 text-brand-sepia group-hover:text-brand-gold transition-colors" />
                        </div>
                        <h4 className="font-serif font-medium text-lg mb-2">Leilão {auc.id.slice(-4)}</h4>
                        <div className="flex gap-4 text-xs text-brand-sepia font-medium">
                          <span>{auc.lots.length} Lotes</span>
                          <span>{auc.clients.length} Clientes</span>
                          {auc.createdAt?.seconds && (
                            <span className="ml-auto text-[9px] uppercase opacity-50">
                              {new Date(auc.createdAt.seconds * 1000).toLocaleTimeString()}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-[50vh]">
            <div className="flex gap-2">
              <div className="w-2 h-2 bg-[#D4AF37] rounded-full animate-bounce [animation-delay:-0.3s]" />
              <div className="w-2 h-2 bg-[#D4AF37] rounded-full animate-bounce [animation-delay:-0.15s]" />
              <div className="w-2 h-2 bg-[#D4AF37] rounded-full animate-bounce" />
            </div>
            <p className="mt-4 text-sm text-[#8E867E] font-serif">O especialista está analisando sua conversa...</p>
          </div>
        )}
      </main>
      
      {/* Decorative Elements */}
      <div className="fixed top-0 right-0 w-96 h-96 bg-[#D4AF37]/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl -z-10" />
      <div className="fixed bottom-0 left-0 w-96 h-96 bg-[#8B4513]/5 rounded-full translate-y-1/2 -translate-x-1/2 blur-3xl -z-10" />
    </div>
  );
}

function NavIcon({ icon, active, onClick, label, variant = 'light' }: { icon: React.ReactNode, active: boolean, onClick?: () => void, label: string, variant?: 'light' | 'dark' }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "relative w-12 h-12 rounded-xl flex items-center justify-center transition-all group border",
        active 
          ? "bg-brand-gold text-brand-navy shadow-lg shadow-amber-900/20 border-brand-gold" 
          : variant === 'dark'
            ? "text-brand-gold/50 hover:bg-white/5 hover:text-brand-gold border-transparent"
            : "text-brand-sepia hover:bg-white hover:text-brand-navy border-transparent"
      )}
    >
      {icon}
      <span className="absolute left-full ml-4 px-2 py-1 bg-brand-navy text-white text-[10px] rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 border border-brand-gold/20">
        {label}
      </span>
      {active && variant === 'dark' && <div className="absolute -left-12 w-1 h-8 bg-brand-gold rounded-r-full" />}
    </button>
  );
}

function StatCard({ title, value, icon, trend }: { title: string, value: string | number, icon: React.ReactNode, trend?: string }) {
  return (
    <div className="bg-white border border-[#E5E0DA] rounded-3xl p-6 hover:shadow-lg hover:shadow-amber-900/5 transition-all">
      <div className="flex justify-between items-start mb-4">
        <div className="w-10 h-10 bg-[#F5F2EF] rounded-2xl flex items-center justify-center">
          {icon}
        </div>
        <button className="text-[#8E867E] hover:text-[#1A1817] transition-colors"><MoreVertical className="w-4 h-4" /></button>
      </div>
      <div>
        <p className="text-[#8E867E] text-[10px] uppercase tracking-wider font-semibold mb-1">{title}</p>
        <p className="text-3xl font-serif font-medium">{value}</p>
        {trend && (
          <p className="text-[10px] text-green-600 mt-2 flex items-center gap-1 font-medium bg-green-50 w-fit px-2 py-0.5 rounded-full">
            <TrendingUp className="w-3 h-3" /> {trend}
          </p>
        )}
      </div>
    </div>
  );
}

