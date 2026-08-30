import { useEffect, useState } from 'react';
import axios from 'axios';
import './App.css'; // Mantenha ou ajuste conforme seu gosto visual

interface Pedido {
  id: string;
  valor_total: number;
  status: string;
  criado_em: string;
}

function App() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [valorTotal, setValorTotal] = useState<number>(150);
  const [loading, setLoading] = useState(false);

  // Função para buscar pedidos do backend
  const fetchPedidos = async () => {
    try {
      const response = await axios.get('http://localhost:3000/pedidos');
      setPedidos(response.data);
    } catch (error) {
      console.error('Erro ao buscar pedidos', error);
    }
  };

  // Polling configurado para rodar a cada 2 segundos
  useEffect(() => {
    fetchPedidos();
    const interval = setInterval(fetchPedidos, 2000);
    return () => clearInterval(interval);
  }, []);

  // Envia a requisição de criação (Passo 1 do fluxo feliz)
  const handleCriarPedido = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post('http://localhost:3000/pedidos', {
        itens: [
          { produto_id: 'prod-123', quantidade: 1, preco: valorTotal }
        ],
        valor_total: valorTotal
      });
      setValorTotal(Math.floor(Math.random() * (12000 - 50 + 1) + 50)); // Randomiza o próximo
      fetchPedidos();
    } catch (error) {
      console.error('Erro ao criar pedido', error);
      alert('Falha ao criar o pedido');
    } finally {
      setLoading(false);
    }
  };

  // Auxiliar para as cores do pipeline
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'criado': return '#f39c12'; // Laranja
      case 'confirmado': return '#27ae60'; // Verde
      case 'cancelado': return '#c0392b'; // Vermelho
      default: return '#7f8c8d'; // Cinza
    }
  };

  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>Event-Driven Order Processing 🚀</h1>
      
      <div style={{ marginBottom: '2rem', padding: '1rem', border: '1px solid #ccc', borderRadius: '8px' }}>
        <h2>Criar Novo Pedido</h2>
        <form onSubmit={handleCriarPedido}>
          <label style={{ marginRight: '1rem' }}>
            Valor Total (R$):
            <input 
              type="number" 
              value={valorTotal} 
              onChange={(e) => setValorTotal(Number(e.target.value))} 
              style={{ marginLeft: '0.5rem', padding: '0.3rem' }}
            />
          </label>
          <button type="submit" disabled={loading} style={{ padding: '0.5rem 1rem' }}>
            {loading ? 'Criando...' : 'Finalizar Compra'}
          </button>
        </form>
        <small style={{ display: 'block', marginTop: '10px', color: '#666' }}>
          *Dica: Valores acima de R$ 10.000 são recusados automaticamente pelo Serviço de Pagamento.
        </small>
      </div>

      <h2>Dashboard de Pedidos em Tempo Real</h2>
      <div style={{ display: 'grid', gap: '1rem' }}>
        {pedidos.map(pedido => (
          <div key={pedido.id} style={{ padding: '1rem', border: '1px solid #ddd', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>ID:</strong> {pedido.id.substring(0, 8)}... <br/>
              <strong>Valor:</strong> R$ {Number(pedido.valor_total).toFixed(2)}
            </div>
            <div>
              <span style={{ 
                padding: '0.5rem 1rem', 
                borderRadius: '20px', 
                backgroundColor: getStatusColor(pedido.status),
                color: '#fff',
                fontWeight: 'bold',
                textTransform: 'uppercase'
              }}>
                {pedido.status}
              </span>
            </div>
          </div>
        ))}
        {pedidos.length === 0 && <p>Nenhum pedido encontrado. Crie um acima!</p>}
      </div>
    </div>
  );
}

export default App;