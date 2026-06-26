import { useState, useEffect } from "react";
import { initAuth, googleSignIn, logout } from "./firebase";
import { User as FirebaseUser } from "firebase/auth";
import { Service, CharterAnalysis, AuthUser } from "./types";
import { ServiceCard } from "./components/ServiceCard";
import { GsiButton } from "./components/GsiButton";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  Sparkles,
  Download,
  LogOut,
  Plus,
  Trash2,
  Save,
  FileText,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Mail,
  FolderOpen,
  Shield,
  Activity,
  ArrowRight,
  Printer,
  ChevronRight,
  Info,
  X
} from "lucide-react";

export default function App() {
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  
  // Analysis settings
  const [query, setQuery] = useState("denúncia OR requerimento OR pedido OR anuência OR assinatura OR serviço OR solicitação OR dúvida OR agendamento OR chamado OR demanda OR requisição OR pleito OR ofício OR petição OR processo OR reclamação OR queixa OR esclarecimento OR informação OR manifestação OR recurso OR contestação OR sugestão OR ouvidoria OR autorização OR validação OR homologação OR atestado OR declaração OR certificação OR despacho OR parecer OR liberação OR ateste OR matrícula OR rematrícula OR transferência OR histórico OR diploma OR certificado OR ementa OR trancamento OR cancelamento OR bolsa OR auxílio OR passe OR justificativa OR abono OR revisão OR dispensa");
  const [limit, setLimit] = useState(2000);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Active Charter Data
  const [sectorName, setSectorName] = useState("");
  const [analysisSummary, setAnalysisSummary] = useState("");
  const [services, setServices] = useState<Service[]>([]);
  const [emailsAnalyzed, setEmailsAnalyzed] = useState(0);
  const [activeQueryUsed, setActiveQueryUsed] = useState("");

  // Storage / App states
  const [savedCharters, setSavedCharters] = useState<CharterAnalysis[]>([]);
  const [activeTab, setActiveTab] = useState<"create" | "saved">("create");
  const [isHasGemini, setIsHasGemini] = useState(true);

  // Listen to Auth State
  useEffect(() => {
    const unsubscribe = initAuth(
      (firebaseUser, accessToken) => {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        });
        setToken(accessToken);
        setNeedsAuth(false);
        setIsLoadingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsLoadingAuth(false);
      }
    );

    // Check backend API connection
    fetch("/api/config")
      .then((res) => res.json())
      .then((data) => {
        setIsHasGemini(data.hasGeminiKey);
      })
      .catch((err) => console.error("Erro ao verificar configuração:", err));

    // Load saved charters from localStorage
    try {
      const stored = localStorage.getItem("ifpr_carta_servicos");
      if (stored) {
        setSavedCharters(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Erro ao carregar rascunhos salvos:", e);
    }

    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    setIsLoadingAuth(true);
    setApiError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser({
          uid: result.user.uid,
          email: result.user.email,
          displayName: result.user.displayName,
          photoURL: result.user.photoURL,
        });
        setToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch (err: any) {
      console.error("Login falhou:", err);
      setApiError("Não foi possível autenticar com o Google. Certifique-se de permitir pop-ups.");
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const handleLogout = async () => {
    setNeedsAuth(true);
    setUser(null);
    setToken(null);
    await logout();
  };

  // Perform Gemini Email analysis on the backend
  const handleAnalyze = async () => {
    if (!token) {
      setApiError("Sua sessão expirou. Por favor, faça login novamente.");
      setNeedsAuth(true);
      return;
    }

    setIsAnalyzing(true);
    setApiError(null);
    setSuccessMessage(null);

    try {
      const response = await fetch("/api/analyze-emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: token,
          query,
          limit,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Erro desconhecido ao analisar os e-mails.");
      }

      const data = await response.json();

      if (!data.services || data.services.length === 0) {
        setApiError("Nenhum serviço relevante foi extraído. Tente ajustar o termo de pesquisa do e-mail.");
        return;
      }

      // Add unique IDs to fetched services
      const formattedServices = data.services.map((svc: any, idx: number) => ({
        ...svc,
        id: `svc-${Date.now()}-${idx}`,
      }));

      setSectorName(data.sectorInferredName || "Setor Incompatível");
      setAnalysisSummary(data.analysisSummary || "Carta gerada a partir da análise inteligente de e-mails.");
      setServices(formattedServices);
      setEmailsAnalyzed(data.emailsAnalyzed || 0);
      setActiveQueryUsed(data.queryUsed || query);
      
      setSuccessMessage(`Carta de Serviços do Setor "${data.sectorInferredName}" gerada com sucesso!`);
    } catch (err: any) {
      console.error("Análise falhou:", err);
      setApiError(err.message || "Falha ao conectar com o servidor para realizar a análise.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Update a single service
  const handleUpdateService = (updated: Service) => {
    setServices(services.map((s) => (s.id === updated.id ? updated : s)));
    showAutoMessage("Serviço atualizado localmente!");
  };

  // Delete a service
  const handleDeleteService = (id: string) => {
    setServices(services.filter((s) => s.id !== id));
    showAutoMessage("Serviço excluído da lista!");
  };

  // Add an empty service template
  const handleAddCustomService = () => {
    const newService: Service = {
      id: `svc-custom-${Date.now()}`,
      name: "Novo Serviço Personalizado",
      description: "Escreva a descrição do serviço fornecido pelo setor.",
      targetAudience: "Servidores, Alunos e Comunidade",
      channels: "E-mail institucional, Portal do Aluno",
      requirementsAndSteps: "1. Solicitar via e-mail.\n2. Aguardar verificação.\n3. Receber resposta formal.",
      estimatedTime: "Até 3 dias úteis",
      evidenceEmails: ["Criado manualmente pelo gestor"],
    };
    setServices([newService, ...services]);
    showAutoMessage("Serviço em branco adicionado no topo!");
  };

  // Temp auto-dismiss notification
  const showAutoMessage = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  // Save the charter to localStorage
  const handleSaveDraft = () => {
    if (!sectorName) {
      setApiError("Dê um nome ao setor antes de salvar.");
      return;
    }

    const newCharter: CharterAnalysis = {
      sectorInferredName: sectorName,
      analysisSummary,
      services,
      emailsAnalyzed,
      queryUsed: activeQueryUsed || query,
      date: new Date().toLocaleString("pt-BR"),
    };

    const updated = [newCharter, ...savedCharters.filter((c) => c.sectorInferredName !== sectorName)];
    setSavedCharters(updated);
    localStorage.setItem("ifpr_carta_servicos", JSON.stringify(updated));
    showAutoMessage("Rascunho da Carta de Serviços salvo com sucesso!");
  };

  // Load a saved charter draft
  const handleLoadDraft = (charter: CharterAnalysis) => {
    setSectorName(charter.sectorInferredName);
    setAnalysisSummary(charter.analysisSummary);
    setServices(charter.services);
    setEmailsAnalyzed(charter.emailsAnalyzed);
    setActiveQueryUsed(charter.queryUsed);
    setActiveTab("create");
    showAutoMessage(`Carregado: Rascunho de ${charter.sectorInferredName}`);
  };

  // Delete a saved charter
  const handleDeleteSavedCharter = (index: number) => {
    const updated = savedCharters.filter((_, i) => i !== index);
    setSavedCharters(updated);
    localStorage.setItem("ifpr_carta_servicos", JSON.stringify(updated));
    showAutoMessage("Rascunho excluído!");
  };

  // Export to Markdown formatted for Portuguese public guidelines
  const downloadMarkdown = () => {
    let md = `# CARTA DE SERVIÇOS AO USUÁRIO\n`;
    md += `## Setor: ${sectorName || "Não especificado"}\n\n`;
    md += `> **Resumo do Setor e Escopo de Atuação:**\n`;
    md += `> ${analysisSummary || "Carta de serviços elaborada com apoio de inteligência artificial baseada em interações de e-mail institucional."}\n\n`;
    md += `--- \n\n`;
    md += `**Metadados de Geração:**\n`;
    md += `- E-mails analisados para mapeamento: ${emailsAnalyzed}\n`;
    md += `- Filtro de busca utilizado: \`${activeQueryUsed || "Nenhum"}\`\n`;
    md += `- Data de compilação: ${new Date().toLocaleDateString("pt-BR")}\n\n`;
    md += `--- \n\n`;
    md += `## SERVIÇOS PRESTADOS PELO SETOR\n\n`;

    services.forEach((s, idx) => {
      md += `### ${idx + 1}. ${s.name}\n`;
      md += `- **O que é (Descrição):** ${s.description}\n`;
      md += `- **Público-alvo:** ${s.targetAudience}\n`;
      md += `- **Como solicitar (Etapas e Requisitos):**\n\n  ${s.requirementsAndSteps.replace(/\n/g, "\n  ")}\n\n`;
      md += `- **Canais de Atendimento:** ${s.channels}\n`;
      md += `- **Prazo Estimado de Resolução:** ${s.estimatedTime}\n`;
      md += `\n*Evidenciado a partir de interações de e-mail: ${s.evidenceEmails.join("; ")}*\n\n`;
      md += `--- \n\n`;
    });

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Carta_de_Servicos_${sectorName.replace(/\s+/g, "_")}.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export to JSON
  const downloadJSON = () => {
    const dataToSave: CharterAnalysis = {
      sectorInferredName: sectorName,
      analysisSummary,
      services,
      emailsAnalyzed,
      queryUsed: activeQueryUsed,
      date: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(dataToSave, null, 2)], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Carta_de_Servicos_${sectorName.replace(/\s+/g, "_")}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const progressPercentage = services.length === 0 ? 15 : services.length === 1 ? 40 : services.length === 2 ? 70 : 95;

  return (
    <div className="h-screen w-screen bg-slate-100 text-slate-800 flex flex-col font-sans selection:bg-blue-100 overflow-hidden">
      {/* Banner de Erro Crítico (Configuração) */}
      {!isHasGemini && (
        <div className="bg-amber-600 text-white px-4 py-2 text-center text-xs font-medium flex items-center justify-center gap-2 shrink-0 z-50">
          <AlertCircle className="w-4 h-4 flex-shrink-0 animate-bounce" />
          <span>O backend não possui a chave GEMINI_API_KEY configurada. Configure-a para habilitar a inteligência artificial.</span>
        </div>
      )}

      {needsAuth ? (
        /* Authentication Screen (Centered Card style matching theme) */
        <div className="flex-1 flex items-center justify-center bg-slate-50 overflow-y-auto p-4" id="login-container">
          <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-sm p-8 text-center relative overflow-hidden my-8">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-blue-600" />
            
            <div className="mx-auto w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-6 border border-blue-100">
              <Mail className="w-8 h-8 text-blue-600" />
            </div>

            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Mapeador de Carta de Serviços
            </h2>
            <p className="text-slate-600 mt-3 text-sm leading-relaxed">
              Esta ferramenta acessa o seu e-mail institucional (Gmail) de forma <strong>segura</strong> e 
              <strong> apenas para leitura</strong>. Com o apoio da IA Gemini, identificamos solicitações, 
              dúvidas e processos recorrentes para gerar um rascunho estruturado da sua 
              <strong> Carta de Serviços do Setor</strong> segundo o padrão normativo brasileiro.
            </p>

            <div className="my-6 p-4 bg-slate-50 rounded-lg border border-slate-200 text-left space-y-3 max-w-md mx-auto">
              <div className="flex gap-3 text-xs text-slate-600">
                <Shield className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-semibold">Privacidade de Dados</strong>
                  O conteúdo dos seus e-mails é processado estritamente em tempo de execução para extrair os tópicos. Nenhum e-mail é armazenado pela aplicação.
                </div>
              </div>
              <div className="flex gap-3 text-xs text-slate-600">
                <CheckCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-900 block font-semibold">Conformidade Legal</strong>
                  Geração alinhada aos requisitos da Lei nº 13.460/2017 e às boas práticas da administração pública brasileira.
                </div>
              </div>
            </div>

            {isLoadingAuth ? (
              <div className="flex items-center justify-center gap-3 py-3">
                <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
                <span className="text-xs font-semibold text-slate-600">Iniciando sessão segura...</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <GsiButton onClick={handleLogin} />
                <p className="text-xs text-slate-400">
                  Acesso de leitura restrito e revogável a qualquer momento na sua conta Google.
                </p>
              </div>
            )}

            {apiError && (
              <div className="mt-6 p-4 bg-red-50 text-red-700 text-xs rounded-lg border border-red-100 flex items-start gap-3 text-left">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-500" />
                <div>
                  <p className="font-bold">Erro de autenticação</p>
                  <p>{apiError}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Logged In Workspace with Professional Polish Sidebar + Main Layout */
        <div className="flex-1 flex h-screen w-full bg-slate-50 font-sans overflow-hidden">
          
          {/* Sidebar Navigation */}
          <aside className="w-64 bg-slate-900 text-white flex flex-col shrink-0" id="app-sidebar">
            <div className="p-6">
              {/* Branding */}
              <div className="flex items-center gap-2 mb-8">
                <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center">
                  <span className="font-bold text-white text-sm">CS</span>
                </div>
                <div>
                  <h1 className="text-md font-bold tracking-tight uppercase text-slate-100">CharterGen</h1>
                  <p className="text-[10px] text-slate-400 font-mono">IFPR / SERVIÇOS</p>
                </div>
              </div>

              {/* Navigation Tabs */}
              <nav className="space-y-1">
                <button
                  onClick={() => setActiveTab("create")}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded text-sm font-medium transition-all text-left cursor-pointer ${
                    activeTab === "create"
                      ? "bg-slate-800 border-l-4 border-blue-500 text-white"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <span>📥 Análise de E-mails</span>
                </button>
                <button
                  onClick={() => setActiveTab("saved")}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded text-sm font-medium transition-all text-left cursor-pointer ${
                    activeTab === "saved"
                      ? "bg-slate-800 border-l-4 border-blue-500 text-white"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <span>📁 Rascunhos Salvos ({savedCharters.length})</span>
                </button>
                <div className="pt-4 pb-2">
                  <p className="px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">Apoio de Gestão</p>
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5 text-slate-500 rounded text-xs font-medium">
                  <span>📋 Serviços Identificados</span>
                </div>
                <div className="flex items-center gap-3 px-4 py-2.5 text-slate-500 rounded text-xs font-medium">
                  <span>⚙️ Configurações</span>
                </div>
              </nav>
            </div>

            {/* Progress indicator card matching Design HTML */}
            <div className="mt-auto p-6">
              <div className="p-4 bg-slate-800 rounded-lg border border-slate-700/50">
                <p className="text-[10px] text-slate-400 mb-1.5 uppercase font-bold tracking-wider">Progresso da Carta</p>
                <div className="w-full bg-slate-700 rounded-full h-1.5 mb-2 overflow-hidden">
                  <div 
                    className="bg-blue-500 h-1.5 rounded-full transition-all duration-500" 
                    style={{ width: `${progressPercentage}%` }}
                  />
                </div>
                <p className="text-xs text-slate-200 font-medium">{progressPercentage}% Concluído</p>
              </div>
            </div>
          </aside>

          {/* Main Content Pane */}
          <main className="flex-1 flex flex-col overflow-hidden">
            
            {/* Top Header */}
            <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0">
              <div className="flex items-center gap-4">
                <h2 className="text-lg font-bold text-slate-800">
                  {activeTab === "create" ? "Mapeamento de Serviços" : "Gerenciador de Cartas"}
                </h2>
                <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-bold rounded uppercase tracking-wider">
                  {sectorName ? sectorName.toUpperCase() : "INSTITUCIONAL"}
                </span>
              </div>

              <div className="flex items-center gap-4">
                {/* Save Draft & Export Button if Create view and has data */}
                {activeTab === "create" && services.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleSaveDraft}
                      className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded border border-slate-200 transition-colors cursor-pointer"
                    >
                      Salvar Rascunho
                    </button>
                    <button
                      onClick={downloadMarkdown}
                      className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded border border-slate-200 transition-colors cursor-pointer"
                    >
                      Exportar Markdown (.md)
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="px-3.5 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> Exportar PDF
                    </button>
                  </div>
                )}

                {/* Profile Widget */}
                {user && (
                  <div className="flex items-center gap-2 pl-4 border-l border-slate-200">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || "Usuário"}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full border border-slate-200"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-bold">
                        {user.displayName?.charAt(0) || "U"}
                      </div>
                    )}
                    <span className="text-xs font-semibold text-slate-700 hidden md:inline max-w-[120px] truncate">
                      {user.displayName || user.email}
                    </span>
                    <button
                      onClick={handleLogout}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-slate-50 rounded transition-colors cursor-pointer ml-1"
                      title="Sair da Conta"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </header>

            {/* Error & Success Toasts */}
            <div className="px-8 pt-4 shrink-0 space-y-2">
              {apiError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center justify-between gap-3 animate-fade-in">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                    <span><strong>Aviso:</strong> {apiError}</span>
                  </div>
                  <button onClick={() => setApiError(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {successMessage && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800 flex items-center justify-between gap-3 animate-fade-in">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-blue-600 flex-shrink-0" />
                    <span>{successMessage}</span>
                  </div>
                  <button onClick={() => setSuccessMessage(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Content Area Split */}
            <div className="flex-1 flex overflow-hidden">
              
              {activeTab === "create" ? (
                <>
                  {/* Left Side: Analysis Feed & Settings */}
                  <section className="w-80 border-r border-slate-200 flex flex-col bg-white shrink-0">
                    <div className="p-4 bg-slate-50 border-b border-slate-200">
                      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Configuração de Busca</h3>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-4 space-y-5">
                      {/* Email query filter */}
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-slate-500 uppercase">
                          Filtro de busca no Gmail
                        </label>
                        <input
                          type="text"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Ex: serviço OR solicitação"
                          className="w-full text-xs bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 focus:bg-white focus:border-blue-500 focus:outline-none font-mono"
                        />
                        <p className="text-[10px] text-slate-400 leading-normal">
                          Usa operadores de busca do Gmail para rastrear e-mails correspondentes.
                        </p>
                      </div>

                      {/* Limit selection */}
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-slate-500 uppercase">
                          Limite de Varredura
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[2000, 4000, 6000].map((num) => (
                            <button
                              key={num}
                              onClick={() => setLimit(num)}
                              className={`py-1.5 text-xs font-bold border rounded transition-all cursor-pointer ${
                                limit === num
                                  ? "bg-slate-900 text-white border-slate-900"
                                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              {num} msgs
                            </button>
                          ))}
                        </div>
                        <p className="text-[10px] text-slate-400 leading-normal">
                          Analisa as mensagens mais recentes filtradas para gerar os dados estruturados.
                        </p>
                      </div>

                      {/* Action trigger */}
                      <button
                        onClick={handleAnalyze}
                        disabled={isAnalyzing || !isHasGemini}
                        className="w-full inline-flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-2.5 rounded transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        id="start-analysis-btn"
                      >
                        {isAnalyzing ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin" />
                            Analisando com IA...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 mr-2" />
                            Analisar E-mails
                          </>
                        )}
                      </button>

                      <div className="h-px bg-slate-100 my-4" />

                      {/* Info Tips panel */}
                      <div className="p-3.5 bg-blue-50/50 rounded border border-blue-100/50 space-y-2">
                        <h4 className="text-[11px] font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1">
                          <Info className="w-3.5 h-3.5" /> Requisitos Legais
                        </h4>
                        <p className="text-[10px] text-slate-600 leading-relaxed">
                          A Carta de Serviços (Lei 13.460/2017) deve ser clara, atualizada, e detalhar etapas, prazos e canais oficiais de acesso aos cidadãos.
                        </p>
                        <ul className="text-[9px] text-slate-500 space-y-1 list-disc pl-3">
                          <li>Use linguagem cidadã e simples.</li>
                          <li>Identifique os públicos prioritários.</li>
                          <li>Estipule prazos viáveis.</li>
                        </ul>
                      </div>
                    </div>
                  </section>

                  {/* Right Side: Service Charter Draft Visualisation */}
                  <section className="flex-1 flex flex-col bg-slate-100 overflow-hidden">
                    <div className="p-4 bg-white border-b border-slate-200 flex justify-between items-center shrink-0">
                      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                        Visualização da Carta de Serviços
                      </h3>
                      {services.length > 0 && (
                        <button
                          onClick={handleAddCustomService}
                          className="inline-flex items-center text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" /> Adicionar Serviço Manual
                        </button>
                      )}
                    </div>

                    <div className="flex-1 p-6 md:p-8 overflow-y-auto">
                      {isAnalyzing ? (
                        /* Loading State matching Professional theme */
                        <div className="max-w-xl mx-auto bg-white rounded-lg border border-slate-200 p-12 text-center shadow-xs flex flex-col items-center justify-center min-h-[350px] mt-8">
                          <div className="relative mb-6">
                            <div className="w-12 h-12 rounded-full border-4 border-slate-100 border-t-blue-600 animate-spin" />
                            <div className="absolute inset-0 flex items-center justify-center">
                              <Activity className="w-4 h-4 text-blue-600 animate-pulse" />
                            </div>
                          </div>
                          <h3 className="text-md font-bold text-slate-800">
                            Extraindo Serviços de Atendimento...
                          </h3>
                          <p className="text-xs text-slate-500 max-w-sm mt-2 leading-relaxed">
                            Mapeando interações com o Gmail de forma segura e utilizando o modelo Gemini AI para gerar seu rascunho de Carta.
                          </p>
                        </div>
                      ) : services.length > 0 ? (
                        /* Paper style visual layout of the Official Service Charter */
                        <div className="max-w-2xl mx-auto bg-white p-8 md:p-12 shadow-sm border border-slate-200 min-h-full rounded relative" id="generated-charter-result">
                          
                          {/* Top Official Header bar */}
                          <div className="text-center mb-8 border-b-2 border-slate-900 pb-4">
                            <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">
                              Serviço Público Federal
                            </p>
                            <h4 className="text-xl font-serif font-bold uppercase tracking-tighter text-slate-900">
                              Carta de Serviços ao Usuário
                            </h4>
                            
                            {/* Sector Name Edit Box */}
                            <div className="mt-4 max-w-xs mx-auto">
                              <label className="block text-[9px] text-slate-400 uppercase font-bold tracking-wider mb-0.5">Setor Solicitante</label>
                              <input
                                type="text"
                                value={sectorName}
                                onChange={(e) => setSectorName(e.target.value)}
                                className="text-center text-xs font-bold text-slate-800 bg-slate-50 hover:bg-slate-100 focus:bg-white rounded px-2 py-1 w-full border border-slate-200 focus:border-blue-500 focus:outline-none uppercase"
                                placeholder="Nome do Setor / Divisão"
                              />
                            </div>
                          </div>

                          {/* Sector Description Box */}
                          <div className="mb-8 p-4 bg-slate-50 rounded border border-slate-150">
                            <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                              Resumo do Setor & Escopo de Atuação
                            </label>
                            <textarea
                              value={analysisSummary}
                              onChange={(e) => setAnalysisSummary(e.target.value)}
                              rows={3}
                              className="w-full text-xs text-slate-600 bg-white rounded p-2.5 border border-slate-200 focus:border-blue-500 focus:outline-none leading-relaxed resize-none"
                              placeholder="Descreva de forma concisa as atribuições gerais do setor..."
                            />
                            
                            <div className="mt-3 flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100 pt-2.5">
                              <span>Emails analisados: <strong>{emailsAnalyzed}</strong></span>
                              <span className="truncate max-w-[250px]" title={activeQueryUsed}>Filtro: <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-600 font-mono text-[9px]">{activeQueryUsed}</code></span>
                            </div>
                          </div>

                          {/* Services Cards Container */}
                          <div className="space-y-6">
                            <h5 className="text-[11px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-100 pb-2">
                              Serviços Mapeados ({services.length})
                            </h5>
                            
                            <div className="space-y-4">
                              {services.map((svc) => (
                                <ServiceCard
                                  key={svc.id}
                                  service={svc}
                                  onUpdate={handleUpdateService}
                                  onDelete={handleDeleteService}
                                />
                              ))}
                            </div>
                          </div>

                          {/* Notice */}
                          <div className="mt-12 pt-6 border-t border-slate-200 text-center">
                            <p className="text-[10px] text-slate-400 italic">
                              Documento gerado eletronicamente em {new Date().toLocaleDateString("pt-BR")}. Revisão recomendada antes da publicação.
                            </p>
                          </div>
                        </div>
                      ) : (
                        /* Initial Empty State matching theme design rules */
                        <div className="max-w-xl mx-auto bg-white rounded-lg border border-slate-200 p-10 text-center shadow-xs flex flex-col items-center justify-center min-h-[400px] mt-4">
                          <div className="mx-auto w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mb-6 border border-blue-100">
                            <Sparkles className="w-6 h-6 text-blue-600 animate-pulse" />
                          </div>
                          <h3 className="text-md font-bold text-slate-900 tracking-tight">
                            Sua Carta de Serviços está vazia
                          </h3>
                          <p className="text-slate-500 text-xs max-w-sm mt-2 leading-relaxed">
                            Configure os critérios de busca na barra lateral esquerda e clique em <strong>Analisar E-mails</strong>. O assistente de inteligência artificial gerará automaticamente os serviços do seu setor.
                          </p>

                          <div className="mt-8 border-t border-slate-150 pt-6 w-full max-w-md text-left">
                            <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">
                              Fluxo de Mapeamento:
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              <div className="bg-slate-50 p-3 rounded border border-slate-150">
                                <span className="text-[10px] font-bold text-blue-600 block mb-0.5">1. Varredura</span>
                                <span className="text-[9px] text-slate-500 leading-normal block">Busca mensagens por termos comuns de demandas.</span>
                              </div>
                              <div className="bg-slate-50 p-3 rounded border border-slate-150">
                                <span className="text-[10px] font-bold text-blue-600 block mb-0.5">2. IA Gemini</span>
                                <span className="text-[9px] text-slate-500 leading-normal block">Organiza as rotinas e define etapas do processo.</span>
                              </div>
                              <div className="bg-slate-50 p-3 rounded border border-slate-150">
                                <span className="text-[10px] font-bold text-blue-600 block mb-0.5">3. Exportação</span>
                                <span className="text-[9px] text-slate-500 leading-normal block">Carta em conformidade pronta para publicação.</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </section>
                </>
              ) : (
                /* Saved Charters list view */
                <div className="flex-1 bg-slate-50 p-8 overflow-y-auto">
                  <div className="max-w-4xl mx-auto space-y-6" id="saved-charters-container">
                    <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                      <h2 className="text-md font-bold text-slate-900 tracking-tight flex items-center gap-2">
                        <FolderOpen className="w-5 h-5 text-blue-600" /> Rascunhos de Carta Salvos
                      </h2>
                      <span className="text-xs text-slate-500 bg-slate-200 px-2 py-0.5 rounded-full font-semibold">
                        {savedCharters.length} salvos
                      </span>
                    </div>

                    {savedCharters.length === 0 ? (
                      <div className="bg-white rounded-lg border border-slate-200 p-12 text-center text-slate-400 text-xs">
                        Nenhuma Carta de Serviços salva localmente ainda. Mapeie uma nova carta e clique em "Salvar Rascunho".
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {savedCharters.map((charter, idx) => (
                          <div
                            key={idx}
                            className="p-5 border border-slate-200 rounded-lg hover:border-blue-200 hover:shadow-xs transition-all bg-white flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-100">
                                  {charter.services.length} serviços
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {charter.date}
                                </span>
                              </div>

                              <h3 className="text-sm font-bold text-slate-800 uppercase">
                                {charter.sectorInferredName}
                              </h3>
                              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                                {charter.analysisSummary}
                              </p>
                            </div>

                            <div className="flex items-center justify-between border-t border-slate-100 pt-4 mt-4">
                              <button
                                onClick={() => handleLoadDraft(charter)}
                                className="inline-flex items-center text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                              >
                                Carregar no Visualizador <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                              </button>

                              <button
                                onClick={() => handleDeleteSavedCharter(idx)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                title="Excluir"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>

            {/* Footer Stats matching Design HTML */}
            <footer className="h-12 bg-white border-t border-slate-200 flex items-center px-8 justify-between shrink-0">
              <div className="flex gap-6">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                  <span className="text-[11px] text-slate-500 font-medium">IA Ativa: Analisando fluxo de entrada</span>
                </div>
                {user && (
                  <div className="hidden sm:flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">
                      Gmail Conectado: <strong className="text-slate-600">{user.email}</strong>
                    </span>
                  </div>
                )}
              </div>
              <div className="text-[10px] text-slate-400">
                Última atualização: Hoje, {new Date().toLocaleTimeString("pt-BR", { hour: '2-digit', minute: '2-digit' })}
              </div>
            </footer>

          </main>
        </div>
      )}

      {/* Seção invisível na tela, usada exclusivamente para impressão em PDF de alta qualidade */}
      <div className="hidden print:block p-8 bg-white text-slate-900 font-serif max-w-4xl mx-auto" id="printable-charter">
        <div className="text-center mb-8 border-b-2 border-slate-900 pb-4">
          <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-1">
            Serviço Público Federal
          </p>
          <h2 className="text-xl font-serif font-bold uppercase tracking-tighter text-slate-900">
            Carta de Serviços ao Usuário
          </h2>
          <p className="text-xs uppercase tracking-widest text-slate-500 mt-1 font-sans">
            {sectorName || "Órgão / Setor Geral"}
          </p>
        </div>

        {analysisSummary && (
          <div className="mb-6">
            <h3 className="text-xs font-sans font-bold uppercase tracking-wider border-l-4 border-blue-600 pl-2 text-slate-800 mb-2">
              Apresentação e Escopo de Atuação
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed text-justify">
              {analysisSummary}
            </p>
          </div>
        )}

        <div className="space-y-6">
          <h3 className="text-xs font-sans font-bold uppercase tracking-wider border-l-4 border-blue-600 pl-2 text-slate-800 mb-3">
            Serviços Prestados ({services.length})
          </h3>
          
          {services.map((svc, index) => (
            <div key={svc.id} className="pb-6 border-b border-slate-200 last:border-0 avoid-break">
              <h4 className="text-sm font-sans font-bold text-slate-900 mb-2">
                {String(index + 1).padStart(2, "0")}. {svc.name}
              </h4>
              <div className="space-y-1.5 text-xs text-slate-700">
                {svc.description && (
                  <p><strong>Descrição:</strong> {svc.description}</p>
                )}
                {svc.targetAudience && (
                  <p><strong>Público-alvo:</strong> {svc.targetAudience}</p>
                )}
                {svc.estimatedTime && (
                  <p><strong>Prazo estimado para entrega:</strong> {svc.estimatedTime}</p>
                )}
                {svc.channels && (
                  <p><strong>Canais de atendimento:</strong> {svc.channels}</p>
                )}
                {svc.requirementsAndSteps && (
                  <div className="mt-1">
                    <strong>Requisitos e Etapas do Processo:</strong>
                    <div className="mt-1 bg-slate-50 p-3 rounded border border-slate-200 text-slate-600 font-mono text-[10px] leading-relaxed whitespace-pre-line">
                      {svc.requirementsAndSteps}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200 text-center text-[10px] text-slate-400">
          <p>Documento oficial emitido em {new Date().toLocaleDateString("pt-BR")}.</p>
          <p className="mt-1">Carta de Serviços em conformidade com as diretrizes da Lei Federal nº 13.460/2017.</p>
        </div>
      </div>
    </div>
  );
}
