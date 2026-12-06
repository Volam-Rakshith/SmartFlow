import { createRoot } from 'react-dom/client';
import './index.css';
import { WaitCompanion, LoadingScreen } from './components/Loading';
createRoot(document.getElementById('r')!).render(<div><LoadingScreen /><WaitCompanion /></div>);
