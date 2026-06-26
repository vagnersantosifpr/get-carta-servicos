import React, { useState } from "react";
import { Service } from "../types";
import { ChevronDown, ChevronUp, Edit2, Trash2, Check, X, Users, Mail, Clock, HelpCircle, FileText } from "lucide-react";

interface ServiceCardProps {
  service: Service;
  onUpdate: (updated: Service) => void;
  onDelete: (id: string) => void;
}

export const ServiceCard: React.FC<ServiceCardProps> = ({ service, onUpdate, onDelete }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<Service>({ ...service });

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    onUpdate(editForm);
    setIsEditing(false);
  };

  const handleCancel = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditForm({ ...service });
    setIsEditing(false);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    const confirmed = window.confirm(`Tem certeza que deseja excluir o serviço "${service.name}"?`);
    if (confirmed) {
      onDelete(service.id);
    }
  };

  return (
    <div
      id={`service-card-${service.id}`}
      className={`border rounded-xl transition-all duration-300 bg-white ${
        isExpanded ? "shadow-md border-blue-200 ring-1 ring-blue-100" : "hover:shadow-sm border-slate-200"
      }`}
    >
      {/* Header - Click to expand */}
      <div
        onClick={() => !isEditing && setIsExpanded(!isExpanded)}
        className="flex items-center justify-between p-4 sm:p-5 cursor-pointer select-none"
      >
        <div className="flex-1 min-w-0 mr-4">
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
              {editForm.estimatedTime || "Sem prazo"}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-50 text-slate-600 border border-slate-100">
              Público: {editForm.targetAudience || "Geral"}
            </span>
          </div>
          {isEditing ? (
            <input
              type="text"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              onClick={(e) => e.stopPropagation()}
              className="text-lg font-semibold text-slate-800 w-full border-b border-blue-500 focus:outline-none py-1"
              placeholder="Nome do Serviço"
            />
          ) : (
            <h3 className="text-lg font-bold text-slate-800 tracking-tight truncate">
              {service.name}
            </h3>
          )}
          <p className="text-sm text-slate-500 mt-1 truncate max-w-2xl">
            {service.description || "Nenhuma descrição fornecida."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isEditing ? (
            <div className="flex items-center gap-1">
              <button
                onClick={handleSave}
                title="Salvar alterações"
                className="p-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
              >
                <Check className="w-5 h-5" />
              </button>
              <button
                onClick={handleCancel}
                title="Cancelar"
                className="p-1.5 bg-slate-50 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsExpanded(true);
                  setIsEditing(true);
                }}
                title="Editar serviço"
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={handleDelete}
                title="Excluir serviço"
                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className="text-slate-400 pl-2">
            {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </div>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="px-5 pb-6 border-t border-slate-100 bg-slate-50/50 rounded-b-xl space-y-4 pt-5">
          {isEditing ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Descrição do Serviço
                </label>
                <textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  rows={2}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  placeholder="Explique o que é este serviço e o que ele resolve..."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Público-Alvo
                  </label>
                  <input
                    type="text"
                    value={editForm.targetAudience}
                    onChange={(e) => setEditForm({ ...editForm, targetAudience: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    placeholder="Ex: Alunos, Docentes, Servidores, etc."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Prazo Estimado
                  </label>
                  <input
                    type="text"
                    value={editForm.estimatedTime}
                    onChange={(e) => setEditForm({ ...editForm, estimatedTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    placeholder="Ex: Até 48h, 5 dias úteis, etc."
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Canais de Atendimento
                </label>
                <input
                  type="text"
                  value={editForm.channels}
                  onChange={(e) => setEditForm({ ...editForm, channels: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  placeholder="Ex: E-mail institucional, Suap, Atendimento Presencial..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Etapas e Requisitos de Solicitação
                </label>
                <textarea
                  value={editForm.requirementsAndSteps}
                  onChange={(e) => setEditForm({ ...editForm, requirementsAndSteps: e.target.value })}
                  rows={3}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  placeholder="Passo a passo, documentos necessários, formulários..."
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5">
              {/* Description */}
              <div className="bg-white p-3.5 rounded-lg border border-slate-100 shadow-3xs">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-500" /> Descrição do Serviço
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {service.description || "Sem descrição."}
                </p>
              </div>

              {/* Details grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-3.5 rounded-lg border border-slate-100 shadow-3xs">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-indigo-500" /> Público-Alvo
                  </h4>
                  <p className="text-sm text-slate-700 font-medium">
                    {service.targetAudience || "Geral"}
                  </p>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-slate-100 shadow-3xs">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-500" /> Prazo Estimado
                  </h4>
                  <p className="text-sm text-slate-700 font-medium">
                    {service.estimatedTime || "Sob demanda"}
                  </p>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-slate-100 shadow-3xs">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-rose-500" /> Canais de Acesso
                  </h4>
                  <p className="text-sm text-slate-700 font-medium">
                    {service.channels || "E-mail"}
                  </p>
                </div>
              </div>

              {/* Requirements & Steps */}
              <div className="bg-white p-3.5 rounded-lg border border-slate-100 shadow-3xs">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-cyan-500" /> Como solicitar (Etapas & Requisitos)
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {service.requirementsAndSteps || "Enviar e-mail para o setor."}
                </p>
              </div>

              {/* Evidence Emails */}
              {service.evidenceEmails && service.evidenceEmails.length > 0 && (
                <div className="bg-slate-100/50 p-3 rounded-lg border border-slate-200">
                  <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    E-mails que sugerem este serviço:
                  </h4>
                  <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                    {service.evidenceEmails.map((email, idx) => (
                      <li key={idx} className="truncate">
                        "{email}"
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
