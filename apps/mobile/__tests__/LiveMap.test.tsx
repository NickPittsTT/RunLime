import { render } from '@testing-library/react-native';
import { RaceMap } from '@/components/RaceMap';

const mockJump = jest.fn();
jest.mock('@maplibre/maplibre-react-native',()=>{
  const React=jest.requireActual('react');
  return {
    Map:({children}:{children:React.ReactNode})=>children,
    Camera:React.forwardRef(function TestCamera(_:unknown,ref:React.Ref<unknown>){
      React.useImperativeHandle(ref,()=>({jumpTo:mockJump}));
      return null;
    }),
    Marker:()=>null,
  };
});
it('moves the mounted camera with a pin unless the viewer pauses following',()=>{
  const frame=(lat:number,followPin=true)=><RaceMap label="Live" followPin={followPin}
    pins={[{id:'latest',label:'Latest',lng:-61,lat}]} />;
  const view=render(frame(10));
  view.rerender(frame(11));
  expect(mockJump).toHaveBeenLastCalledWith({center:[-61,11]});
  view.rerender(frame(12,false));
  expect(mockJump).toHaveBeenCalledTimes(2);
  view.rerender(frame(12));
  expect(mockJump).toHaveBeenLastCalledWith({center:[-61,12]});
});
