import { Link } from "react-router-dom";
import { EmptyState } from "../components/ui";

export default function NotFound() {
  return (
    <div className="paper">
      <EmptyState title="This page went down the chimney" action={<Link to="/" className="btn-primary">Back to the homepage</Link>}>
        We couldn't find what you were looking for.
      </EmptyState>
    </div>
  );
}
