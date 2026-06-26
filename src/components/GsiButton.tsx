import React from "react";

interface GsiButtonProps {
  onClick: () => void;
  disabled?: boolean;
}

export const GsiButton: React.FC<GsiButtonProps> = ({ onClick, disabled }) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center bg-white border border-slate-300 rounded-lg px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      id="gsi-sign-in-btn"
    >
      <svg className="h-5 w-5 mr-3" viewBox="0 0 24 24">
        <path
          fill="#EA4335"
          d="M12 5.04c1.62 0 3.08.56 4.22 1.65l3.16-3.16C17.47 1.7 14.91 1 12 1 7.24 1 3.2 3.74 1.25 7.73l3.96 3.07C6.15 7.14 8.83 5.04 12 5.04z"
        />
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.8-.07-1.57-.2-2.31H12v4.44h6.44c-.28 1.48-1.12 2.73-2.37 3.58l3.69 2.87c2.16-1.99 3.43-4.91 3.43-8.58z"
        />
        <path
          fill="#FBBC05"
          d="M5.21 14.54a7.17 7.17 0 0 1 0-4.59L1.25 6.88A11.96 11.96 0 0 0 0 12c0 1.83.41 3.57 1.25 5.12l3.96-3.07z"
        />
        <path
          fill="#34A853"
          d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.69-2.87c-1.02.68-2.33 1.09-3.96 1.09-3.17 0-5.85-2.1-6.81-4.94L1.54 16.4C3.49 20.26 7.53 23 12 23z"
        />
      </svg>
      <span>Entrar com o Google</span>
    </button>
  );
};
