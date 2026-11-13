import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';

export function NotFoundPage() {
  return (
    <div className="not-found-page">
      <span className="not-found-icon">
        <Icon name="hospital" size={34} />
      </span>
      <span className="eyebrow">Error 404</span>
      <h1>Página no encontrada</h1>
      <p>La sección que buscas no existe o fue movida.</p>
      <Link to="/" className="btn btn-primary">
        <Icon name="dashboard" size={18} />
        Volver al dashboard
      </Link>
    </div>
  );
}
