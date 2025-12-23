
import React, { useRef, useState } from 'react';
import { AnalysisResult } from '../types.ts';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer } from 'recharts';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

interface ResultDashboardProps {
  data: AnalysisResult;
  onReset: () => void;
}

const ResultDashboard: React.FC<ResultDashboardProps> = ({ data, onReset }) => {
  const dashboardRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  const health = data?.health || { score: 0, summary: '', metrics: [], predictions: [], precautions: [] };
  const insurance = data?.insurance || { summary: '', currentCoverageScore: 0, missingCoverages: [], gaps: [], recommendations: [] };
  
  const metrics = health.metrics || [];
  const chartData = metrics.length > 0 
    ? metrics.map(m => ({
        subject: m.name || '지표',
        A: typeof m.value === 'number' ? m.value : (m.status === 'Normal' ? 80 : m.status === 'Warning' ? 50 : 30),
        fullMark: 100,
      }))
    : [{ subject: '데이터 없음', A: 0, fullMark: 100 }];

  const handleDownloadPDF = async () => {
    if (!dashboardRef.current) return;
    
    setIsGeneratingPDF(true);
    try {
      const element = dashboardRef.current;
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      
      // 모바일 환경일 경우 메모리 부족 방지를 위해 스케일을 낮춤 (고해상도 캡처는 메모리 많이 소모)
      const captureScale = isMobile ? 1.5 : 2;

      const canvas = await html2canvas(element, {
        scale: captureScale,
        useCORS: true,
        logging: false,
        backgroundColor: '#f8fafc',
        windowWidth: 1024, // 일관된 레이아웃을 위해 가상 너비 고정
        onclone: (clonedDoc) => {
          const el = clonedDoc.querySelector('[ref="dashboardRef"]') as HTMLElement;
          if (el) el.style.width = '1024px';
        }
      });
      
      const imgData = canvas.toDataURL('image/jpeg', 0.7); // JPEG로 압축률 높여 용량 최적화
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      
      const fileName = `MediGuard_Report_${new Date().getTime()}.pdf`;

      // 인앱 브라우저(카카오톡, 네이버 등) 대응 로직
      const isAppBrowser = /KAKAOTALK|NAVER|Line|FBAN|FBAV/i.test(navigator.userAgent);

      if (isAppBrowser || isMobile) {
        // Blob 생성 후 새 탭/창 혹은 직접 다운로드 시도
        const blob = pdf.output('blob');
        const blobUrl = URL.createObjectURL(blob);
        
        // 다운로드용 임시 링크 생성
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        link.target = '_blank'; // 새 창 시도 (일부 앱에서 효과적)
        
        document.body.appendChild(link);
        link.click();
        
        // 지연 후 정리
        setTimeout(() => {
          document.body.removeChild(link);
          URL.revokeObjectURL(blobUrl);
        }, 200);
        
        // 일부 웹뷰에서는 클릭으로 안될 수 있으므로 안내 메시지
        if (isAppBrowser) {
          alert('파일 다운로드가 시작되지 않는다면, 우측 상단 메뉴에서 "다른 브라우저로 열기(Chrome/Safari)"를 선택해주세요.');
        }
      } else {
        pdf.save(fileName);
      }
    } catch (error) {
      console.error('PDF generation failed:', error);
      alert('PDF 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Normal': return 'text-emerald-600';
      case 'Warning': return 'text-amber-500';
      case 'Critical': return 'text-red-600';
      default: return 'text-slate-600';
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'High': return 'bg-red-100 text-red-700';
      case 'Medium': return 'bg-amber-100 text-amber-700';
      case 'Low': return 'bg-blue-100 text-blue-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* Top Actions */}
      <div className="flex justify-between items-center no-print">
        <h2 className="text-xl font-black text-slate-800 hidden md:block">분석 결과 리포트</h2>
        <div className="flex gap-2 w-full md:w-auto">
          <button
            onClick={handleDownloadPDF}
            disabled={isGeneratingPDF}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-4 bg-blue-600 text-white rounded-2xl font-bold text-base shadow-xl shadow-blue-200 hover:bg-blue-700 active:scale-95 transition-all disabled:opacity-50"
          >
            {isGeneratingPDF ? (
              <i className="fas fa-circle-notch animate-spin"></i>
            ) : (
              <i className="fas fa-file-pdf"></i>
            )}
            {isGeneratingPDF ? '파일 생성 중...' : 'PDF 리포트 저장'}
          </button>
        </div>
      </div>

      <div ref={dashboardRef} className="space-y-8 p-1">
        {/* PDF Header */}
        <div className="flex items-center justify-between border-b-2 border-slate-100 pb-6 mb-4">
          <div>
            <h1 className="text-2xl font-black text-slate-800">MediGuard AI 분석 보고서</h1>
            <p className="text-sm text-slate-500">본 리포트는 AI 기술을 활용하여 개인 맞춤형으로 작성되었습니다.</p>
          </div>
          <div className="text-right text-xs text-slate-400">
            <p>생성일: {new Date().toLocaleDateString()}</p>
            <p>ID: {Math.random().toString(36).substr(2, 9).toUpperCase()}</p>
          </div>
        </div>

        {/* Overview Section */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-slate-800">종합 건강 점수</h2>
              <span className="text-4xl font-black text-emerald-600">{health.score || 0}<span className="text-lg text-slate-400">/100</span></span>
            </div>
            <p className="text-slate-600 leading-relaxed mb-6 italic">"{health.summary || '분석 결과를 불러올 수 없습니다.'}"</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={chartData}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 12 }} />
                  <Radar name="건강 지표" dataKey="A" stroke="#10b981" fill="#10b981" fillOpacity={0.5} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 flex flex-col">
            <h2 className="text-xl font-bold text-slate-800 mb-6">보험 보장 최적도</h2>
            <div className="flex items-center gap-6 mb-8">
              <div className="relative w-24 h-24">
                 <svg className="w-full h-full" viewBox="0 0 100 100">
                    <circle className="text-slate-100" strokeWidth="10" stroke="currentColor" fill="transparent" r="40" cx="50" cy="50" />
                    <circle 
                      className="text-blue-600" 
                      strokeWidth="10" 
                      strokeDasharray={2 * Math.PI * 40}
                      strokeDashoffset={2 * Math.PI * 40 * (1 - (insurance.currentCoverageScore || 0) / 100)}
                      strokeLinecap="round" 
                      stroke="currentColor" 
                      fill="transparent" 
                      r="40" cx="50" cy="50" 
                      style={{ transform: 'rotate(-90deg)', transformOrigin: '50% 50%' }}
                    />
                 </svg>
                 <div className="absolute inset-0 flex items-center justify-center font-bold text-xl text-blue-700">
                   {insurance.currentCoverageScore || 0}%
                 </div>
              </div>
              <div className="flex-1">
                <p className="text-slate-600 font-medium mb-1">보험 총평</p>
                <p className="text-sm text-slate-500 leading-snug">{insurance.summary || '데이터가 부족합니다.'}</p>
              </div>
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">주요 미보장 항목</h3>
              <div className="flex flex-wrap gap-2">
                {(insurance.missingCoverages || []).map((item, idx) => (
                  <span key={idx} className="px-3 py-1 bg-red-50 text-red-600 rounded-full text-xs font-semibold border border-red-100">
                    <i className="fas fa-exclamation-circle mr-1"></i> {item}
                  </span>
                ))}
                {(insurance.missingCoverages || []).length === 0 && (
                  <span className="text-xs text-slate-400">발견된 미보장 항목이 없습니다.</span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Detailed Analysis */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Health Details */}
          <div className="space-y-6">
            <div className="bg-emerald-50 p-6 rounded-3xl border border-emerald-100">
              <h3 className="text-lg font-bold text-emerald-800 mb-4 flex items-center gap-2">
                <i className="fas fa-heartbeat"></i> 10년 건강 예측 및 주의사항
              </h3>
              <ul className="space-y-3">
                {(health.predictions || []).map((p, i) => (
                  <li key={i} className="flex gap-3 text-emerald-900 text-sm">
                    <span className="text-emerald-400 mt-1">•</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 pt-6 border-t border-emerald-200">
                 <h4 className="text-sm font-bold text-emerald-800 mb-3">건강 관리 제언</h4>
                 <div className="grid grid-cols-1 gap-2">
                   {(health.precautions || []).map((item, i) => (
                     <div key={i} className="bg-white p-3 rounded-xl text-xs text-emerald-700 shadow-sm border border-emerald-100">
                       {item}
                     </div>
                   ))}
                 </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
              <h3 className="text-lg font-bold text-slate-800 mb-4">검진 지표 상세</h3>
              <div className="space-y-4">
                {metrics.map((m, i) => (
                  <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                    <div className="flex-1 mr-4">
                      <h4 className="text-sm font-bold text-slate-700">{m.name}</h4>
                      <p className="text-xs text-slate-500">{m.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block font-bold text-slate-800">{m.value}</span>
                      <span className={`text-[10px] font-black uppercase ${getStatusColor(m.status)}`}>{m.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Insurance Details */}
          <div className="space-y-6">
            <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100">
              <h3 className="text-lg font-bold text-blue-800 mb-4 flex items-center gap-2">
                <i className="fas fa-shield-alt"></i> 부족한 보장 분석 & 추천
              </h3>
              <div className="space-y-4">
                {(insurance.gaps || []).map((gap, i) => (
                  <div key={i} className="bg-white p-4 rounded-2xl shadow-sm border border-blue-100">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-bold text-slate-800">{gap.category}</h4>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${getPriorityBadge(gap.priority)}`}>
                        {gap.priority}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mb-2">현재 상태: {gap.currentStatus}</p>
                    <p className="text-sm text-blue-700 font-medium">💡 제안: {gap.recommendation}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
              <h3 className="text-lg font-bold text-slate-800 mb-4">보험 리모델링 액션 플랜</h3>
              <div className="space-y-3">
                {(insurance.recommendations || []).map((rec, i) => (
                  <div key={i} className="flex items-start gap-3 p-4 bg-slate-50 rounded-2xl">
                    <span className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold shrink-0">
                      {i + 1}
                    </span>
                    <p className="text-sm text-slate-700 leading-relaxed">{rec}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Footer disclaimer */}
        <footer className="bg-slate-900 p-10 rounded-3xl text-center text-slate-400">
          <div className="flex justify-center gap-6 mb-6 opacity-50">
            <i className="fas fa-shield-heart text-3xl"></i>
            <i className="fas fa-microchip text-3xl"></i>
            <i className="fas fa-user-md text-3xl"></i>
          </div>
          <p className="text-sm mb-2 font-bold text-slate-200">MediGuard AI 전문가 분석 시스템</p>
          <p className="text-xs mb-4 leading-relaxed">
            본 분석은 사용자가 업로드한 문서에 기재된 데이터를 바탕으로 생성되었습니다.<br/>
            수치 입력의 정확도나 문서의 가독성에 따라 결과가 달라질 수 있으며,<br/>
            실제 진단이나 보험 설계는 반드시 전문가와 상담하시기 바랍니다.
          </p>
          <div className="pt-6 border-t border-slate-800 text-[10px] uppercase tracking-widest">
            &copy; 2025 MediGuard AI. All rights reserved.
          </div>
        </footer>
      </div>
    </div>
  );
};

export default ResultDashboard;
