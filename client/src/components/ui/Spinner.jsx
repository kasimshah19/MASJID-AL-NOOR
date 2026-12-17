const Spinner = ({ label = 'Loading...' }) => {
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-3 py-8 text-slate-600"
    >
      <span
        aria-hidden="true"
        className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent"
      />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
};

export default Spinner;
