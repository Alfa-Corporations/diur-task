import { Card } from "react-bootstrap";
import { Construction } from "lucide-react";

/** Renderiza la página Placeholder. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="content-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">DIUR TASK</p>
          <h1>{title}</h1>
        </div>
      </div>
      <Card className="empty-state-card">
        <Card.Body>
          <Construction size={28} aria-hidden="true" />
          <h2>Preparado para esta sección</h2>
          <p>Esta pantalla conserva la navegación y quedará lista en la próxima fase autorizada.</p>
        </Card.Body>
      </Card>
    </div>
  );
}
