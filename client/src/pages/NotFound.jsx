import { Link } from "react-router-dom";
import { Button } from "../components/common";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-5xl font-semibold text-slate-300">404</p>
      <h1 className="text-xl font-semibold">This page does not exist</h1>
      <p className="text-sm text-slate-500">The link may be broken, or the page may have moved.</p>
      <Link to="/dashboard"><Button>Back to the dashboard</Button></Link>
    </div>
  );
}
