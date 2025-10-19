import { useState, useEffect, useMemo } from 'react';
import {
  Container,
  Navbar,
  Form,
  Button,
  Row,
  Col,
  Card,
  Modal, // 1. Modal e ícone adicionados
} from 'react-bootstrap';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CalendarPlus,
  ClipboardData,
  ListTask,
  Truck,
  CalendarWeek, // 1. Ícone adicionado
} from 'react-bootstrap-icons';
import { DeliveryForm } from './components/DeliveryForm';
import { DeliveryTable } from './components/DeliveryTable';

export interface Entrega {
  id?: number;
  data_hora_solicitacao: string;
  local_armazenagem: string;
  local_obra: string;
  item_nome: string;
  item_quantidade: number;
  item_unidade_medida: string;
  responsavel_nome?: string;
  responsavel_telefone?: string;
  status: 'Pendente' | 'Entregue';
}

const API_URL = 'http://localhost:3001/api';

function App() {
  const [deliveries, setDeliveries] = useState<Entrega[]>([]);
  const [editingDelivery, setEditingDelivery] = useState<Entrega | null>(null);
  const [filterDate, setFilterDate] = useState(
    new Date().toISOString().split('T')[0],
  );
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  
  // 2. Estados para a funcionalidade de reprogramar
  const [exportDate, setExportDate] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);


  const fetchDeliveries = async () => {
    try {
      const response = await fetch(`${API_URL}/entregas`);
      if (!response.ok) throw new Error('Erro na API');
      const data = await response.json();
      const deliveriesWithStatus = data.map((d: any) => ({ ...d, status: d.status || 'Pendente' }));
      setDeliveries(deliveriesWithStatus);
    } catch (error) {
      console.error('Falha ao buscar entregas:', error);
    }
  };

  useEffect(() => {
    fetchDeliveries();
  }, []);

  useEffect(() => {
    setSelectedIds([]);
  }, [filterDate]);

  const handleStatusChange = async (id: number, newStatus: 'Pendente' | 'Entregue') => {
    const delivery = deliveries.find(d => d.id === id);
    if (!delivery) return;

    const updatedDelivery = { ...delivery, status: newStatus };

    try {
        await fetch(`${API_URL}/entregas/${id}`, { // Assumindo que a rota de update geral pode ser usada
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedDelivery),
        });
        fetchDeliveries();
    } catch (error) {
        console.error('Erro ao atualizar status da entrega:', error);
    }
  };

  const sortedAndFilteredDeliveries = useMemo(() => {
    const filtered = deliveries
      .filter((d) => d.data_hora_solicitacao.substring(0, 10) === filterDate);

    return filtered.sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'Pendente' ? -1 : 1;
      }
      const timeA = new Date(a.data_hora_solicitacao).getTime();
      const timeB = new Date(b.data_hora_solicitacao).getTime();
      if (timeA !== timeB) {
        return timeA - timeB;
      }
      return a.id! - b.id!;
    });
  }, [deliveries, filterDate]);

  const handleSelectAllStatus = async (isChecked: boolean) => {
    const newStatus = isChecked ? 'Entregue' : 'Pendente';
    const visibleDeliveryIds = sortedAndFilteredDeliveries.map(d => d.id!);

    if (visibleDeliveryIds.length === 0) return;

    try {
      // Usando Promise.all para atualizar individualmente, mais compatível com APIs REST padrão
      await Promise.all(
        visibleDeliveryIds.map(id => {
          const delivery = deliveries.find(d => d.id === id);
          if (delivery) {
            const updatedDelivery = { ...delivery, status: newStatus };
            return fetch(`${API_URL}/entregas/${id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(updatedDelivery),
            });
          }
          return Promise.resolve();
        })
      );
      fetchDeliveries();
    } catch (error) {
      console.error('Erro ao atualizar status de múltiplas entregas:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (window.confirm(`Tem certeza que deseja excluir a entrega?`)) {
      try {
        await fetch(`${API_URL}/entregas/${id}`, { method: 'DELETE' });
        fetchDeliveries();
      } catch (error) {
        console.error('Erro ao excluir entrega:', error);
      }
    }
  };

  const handleEdit = (delivery: Entrega) => {
    setEditingDelivery(delivery);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => setEditingDelivery(null);
  const handleSave = () => {
    setEditingDelivery(null);
    fetchDeliveries();
  };

  const formSuggestions = useMemo(() => {
    const origens = [...new Set(deliveries.map(d => d.local_armazenagem))];
    const destinos = [...new Set(deliveries.map(d => d.local_obra))];
    const items = [...new Set(deliveries.map(d => d.item_nome))];
    const responsaveis = [...new Set(deliveries.map(d => d.responsavel_nome).filter(Boolean))] as string[];
    const telefones = [...new Set(deliveries.map(d => d.responsavel_telefone).filter(Boolean))] as string[];
    return { origens, destinos, items, responsaveis, telefones };
  }, [deliveries]);

  const handleSelectItem = (id: number) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = (isChecked: boolean) => {
    setSelectedIds(isChecked ? sortedAndFilteredDeliveries.map(d => d.id!) : []);
  };

  const formatPhoneNumber = (value: string) => {
    if (!value) return "";
    const cleanedValue = value.replace(/\D/g, '');
    const match = cleanedValue.match(/^(\d{2})(\d{5})(\d{4})$/);
    if (match) return `(${match[1]}) ${match[2]}-${match[3]}`;
    return value;
  };

  // 3. Função para lidar com a reprogramação
  const handleExportDeliveries = async () => {
    if (selectedIds.length === 0) {
      alert('Selecione ao menos uma entrega para reprogramar.');
      return;
    }
    if (!exportDate) {
      alert('Por favor, escolha uma nova data para as entregas.');
      return;
    }

    const deliveriesToUpdate = deliveries.filter(d => selectedIds.includes(d.id!));

    try {
      await Promise.all(deliveriesToUpdate.map(delivery => {
        const time = delivery.data_hora_solicitacao.substring(11);
        const newDateTime = `${exportDate}T${time}`;
        const updatedDelivery = { ...delivery, data_hora_solicitacao: newDateTime };

        return fetch(`${API_URL}/entregas/${delivery.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedDelivery),
        });
      }));

      alert('Entregas reprogramadas com sucesso!');
      setShowExportModal(false);
      setExportDate('');
      fetchDeliveries();
    } catch (error) {
      console.error('Erro ao reprogramar entregas:', error);
      alert('Ocorreu um erro ao reprogramar as entregas.');
    }
  };

  const handleGenerateReport = () => {
    if (selectedIds.length === 0) {
      alert('Por favor, selecione ao menos uma entrega para gerar o relatório.');
      return;
    }

    const deliveriesForReport = deliveries
      .filter(d => selectedIds.includes(d.id!))
      .sort((a, b) => new Date(a.data_hora_solicitacao).getTime() - new Date(b.data_hora_solicitacao).getTime());

    const doc = new jsPDF('l', 'mm', 'a4');
    const [year, month, day] = filterDate.split('-');
    const reportDate = `${day}/${month}/${year}`;

    doc.setFontSize(16);
    doc.text('Programação de Caminhões para Entrega de Materiais', 14, 15);
    doc.setFontSize(10);
    doc.text(`Relatório do Dia: ${reportDate}`, 14, 22);

    const tableHead = [['Nº', 'Entregue', 'Hora', 'Local da Obra', 'Material', 'Qtd', 'Un', 'Armazem', 'Responsável', 'Telefone']];
    const tableBody = deliveriesForReport.map((delivery, index) => [
      index + 1, '',
      new Date(delivery.data_hora_solicitacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      delivery.local_obra, delivery.item_nome, delivery.item_quantidade,
      delivery.item_unidade_medida, delivery.local_armazenagem,
      delivery.responsavel_nome || '', formatPhoneNumber(delivery.responsavel_telefone || ''),
    ]);

    autoTable(doc, {
      head: tableHead, body: tableBody, startY: 28, theme: 'striped',
      headStyles: { fillColor: [41, 45, 50] },
      didDrawCell: (data) => {
        if (data.section === 'body' && data.column.index === 1) {
          doc.setLineWidth(0.3); 
          const cell = data.cell;
          const squareSize = 4;
          const x = cell.x + (cell.width - squareSize) / 2;
          const y = cell.y + (cell.height - squareSize) / 2;
          doc.rect(x, y, squareSize, squareSize, 'S');
        }
      },
    });

    const finalY = (doc as any).lastAutoTable.finalY;
    const centerX = doc.internal.pageSize.getWidth() / 2;
    const linhaYMotorista = finalY + 20;
    doc.line(centerX - 50, linhaYMotorista, centerX + 50, linhaYMotorista);
    doc.text('Assinatura do Motorista', centerX, linhaYMotorista + 5, { align: 'center' });
    const linhaYSolicitante = linhaYMotorista + 25;
    doc.line(centerX - 50, linhaYSolicitante, centerX + 50, linhaYSolicitante);
    doc.text('Assinatura do Solicitante', centerX, linhaYSolicitante + 5, { align: 'center' });

    doc.save(`Programacao-Diaria-${reportDate.replace(/\//g, '-')}.pdf`);
  };

  return (
    <>
      <Navbar bg="dark" variant="dark" expand="lg">
        <Container>
          <Navbar.Brand href="#" className="d-flex align-items-center">
            <Truck size={34} className="me-3" />
            Programação de Caminhões para Entrega de Materiais
          </Navbar.Brand>
        </Container>
      </Navbar>

      <Container className="py-4">
        <Card className="mb-4">
          <Card.Header as="h2" className="h5 d-flex align-items-center">
            <CalendarPlus className="me-2" />
            {editingDelivery ? `Editando Entrega (ID: ${editingDelivery.id})` : 'Agendar Nova Entrega'}
          </Card.Header>
          <Card.Body>
            <DeliveryForm onSave={handleSave} deliveryToEdit={editingDelivery} onCancelEdit={handleCancelEdit} suggestions={formSuggestions} />
          </Card.Body>
        </Card>

        <Card>
          <Card.Header>
            {/* 4. Interface do cabeçalho atualizada com o botão Reprogramar */}
            <Row className="align-items-center">
              <Col md={5}>
                <h2 className="h5 mb-2 mb-md-0 d-flex align-items-center">
                  <ListTask className="me-2" /> Entregas Agendadas
                </h2>
              </Col>
              <Col md={7} className="d-flex justify-content-end align-items-center flex-wrap">
                <Form.Group controlId="filterDate" className="me-2 mb-2 mb-md-0" style={{ width: '180px' }}>
                  <Form.Control type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
                </Form.Group>
                
                <Button variant="outline-secondary" onClick={handleGenerateReport} disabled={selectedIds.length === 0} className="me-2 mb-2 mb-md-0">
                  <ClipboardData className="me-1" />
                  Relatório
                </Button>
                
                <Button variant="outline-primary" onClick={() => setShowExportModal(true)} disabled={selectedIds.length === 0} className="mb-2 mb-md-0">
                  <CalendarWeek className="me-1" />
                  Reprogramar
                </Button>
              </Col>
            </Row>
          </Card.Header>
          <Card.Body>
            <DeliveryTable
              deliveries={sortedAndFilteredDeliveries}
              onDelete={handleDelete}
              onEdit={handleEdit}
              onStatusChange={handleStatusChange}
              onSelectAllStatus={handleSelectAllStatus}
              selectedIds={selectedIds}
              onSelectItem={handleSelectItem}
              onSelectAll={handleSelectAll}
            />
          </Card.Body>
        </Card>
      </Container>

      {/* 5. Modal para a funcionalidade de reprogramar */}
      <Modal show={showExportModal} onHide={() => setShowExportModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Reprogramar Entregas</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p>Você selecionou <strong>{selectedIds.length}</strong> entrega(s) para reprogramar.</p>
          <p>Por favor, escolha a nova data de entrega:</p>
          <Form.Group controlId="exportDateModal">
            <Form.Label>Nova Data</Form.Label>
            <Form.Control 
              type="date" 
              value={exportDate} 
              onChange={(e) => setExportDate(e.target.value)} 
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowExportModal(false)}>
            Cancelar
          </Button>
          <Button 
            variant="primary" 
            onClick={handleExportDeliveries} 
            disabled={!exportDate}
          >
            Confirmar Reprogramação
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}

export default App;