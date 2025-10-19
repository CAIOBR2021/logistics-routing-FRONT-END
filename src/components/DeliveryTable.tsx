import React from 'react';
import { Table, Button, Form, Badge } from 'react-bootstrap';
import { PencilSquare, Trash } from 'react-bootstrap-icons';
import type { Entrega } from '../App';

interface DeliveryTableProps {
  deliveries: Entrega[];
  onDelete: (id: number) => void;
  onEdit: (delivery: Entrega) => void;
  onStatusChange: (id: number, newStatus: 'Pendente' | 'Entregue') => void;
  onSelectAllStatus: (isChecked: boolean) => void;
  selectedIds: number[];
  onSelectItem: (id: number) => void;
  onSelectAll: (isChecked: boolean) => void;
}

export const DeliveryTable: React.FC<DeliveryTableProps> = ({
  deliveries,
  onDelete,
  onEdit,
  onStatusChange,
  onSelectAllStatus,
  selectedIds,
  onSelectItem,
  onSelectAll,
}) => {
  const isAllSelectedForReport = deliveries.length > 0 && selectedIds.length === deliveries.length;
  const areAllDelivered = deliveries.length > 0 && deliveries.every(d => d.status === 'Entregue');

  return (
    <Table striped bordered hover responsive>
      <thead>
        <tr>
          <th className="text-center">
            <Form.Check
              type="checkbox"
              title="Selecionar Todos para Relatório"
              checked={isAllSelectedForReport}
              onChange={(e) => onSelectAll(e.target.checked)}
            />
          </th>
          <th style={{ minWidth: '150px' }}>
            <div className="d-flex align-items-center">
              <Form.Check
                type="checkbox"
                title="Marcar Todos como Entregue/Pendente"
                className="me-2"
                checked={areAllDelivered}
                onChange={(e) => onSelectAllStatus(e.target.checked)}
              />
              <span>Status</span>
            </div>
          </th>
          <th>Data/Hora</th>
          <th>Obra</th>
          <th>Item</th>
          <th>Qtd</th>
          <th>Un</th>
          <th>Ações</th>
        </tr>
      </thead>
      <tbody>
        {deliveries.length > 0 ? (
          deliveries.map((delivery) => {
            const isSelected = selectedIds.includes(delivery.id!);
            const isDelivered = delivery.status === 'Entregue';
            const rowClass = `${isSelected ? 'table-primary' : ''} ${isDelivered ? 'delivery-delivered' : ''}`;

            return (
              <tr key={delivery.id} className={rowClass}>
                <td className="text-center">
                  <Form.Check
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onSelectItem(delivery.id!)}
                  />
                </td>
                <td>
                  <div className="d-flex align-items-center">
                    <Form.Check
                      type="checkbox"
                      checked={isDelivered}
                      onChange={(e) => onStatusChange(delivery.id!, e.target.checked ? 'Entregue' : 'Pendente')}
                      className="me-2"
                    />
                    <Badge bg={isDelivered ? 'success' : 'warning'}>
                      {isDelivered ? 'Entregue' : 'Pendente'}
                    </Badge>
                  </div>
                </td>
                <td>{new Date(delivery.data_hora_solicitacao).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                <td>{delivery.local_obra}</td>
                <td>{delivery.item_nome}</td>
                <td>{delivery.item_quantidade}</td>
                <td>{delivery.item_unidade_medida}</td>
                <td>
                  <Button variant="outline-primary" size="sm" onClick={() => onEdit(delivery)} className="me-2" title="Editar"><PencilSquare /></Button>
                  <Button variant="outline-danger" size="sm" onClick={() => onDelete(delivery.id!)} title="Excluir"><Trash /></Button>
                </td>
              </tr>
            );
          })
        ) : (
          <tr><td colSpan={8} className="text-center">Nenhuma entrega agendada para esta data.</td></tr>
        )}
      </tbody>
    </Table>
  );
};